import { parsePhoneNumberFromString } from "libphonenumber-js";
import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { canonicalContact } from "@/modules/muse-capture/repository";
import {
  resolveVideoContactOrigin,
  retainVideoContactOrigin,
} from "@/modules/video-distribution/contact-attribution-service";
import { recordDistributionContactSafely } from "@/modules/video-distribution/contact-results-service";
import { hashWhatsappVisitor } from "@/modules/whatsapp-reports/policy";
import {
  buildProfessionalFullDisplayName,
  getProfessionalWhatsappDisplayName,
} from "@/utils/professional-name";
import { buildLectumWhatsappUrl } from "@/utils/whatsapp-contact";
import type {
  DirectoryPsychologistContactResponse,
  IContactClickDTO,
  IContactDTO,
} from "../DTOs/IContactDTO";
import type { IContactRepository } from "./interfaces/IContactRepository";

type ContactError = "not_found" | "patient_phone_invalid" | "whatsapp_unavailable";

export type ContactRepositoryResult =
  | {
      ok: true;
      data: DirectoryPsychologistContactResponse;
    }
  | {
      ok: false;
      reason: ContactError;
    };

const normalizePhone = (value: string) => {
  const parsed = parsePhoneNumberFromString(value, "BR");

  if (!parsed?.isValid()) return null;

  return parsed.number;
};

const toWhatsAppUrl = (
  phone: string,
  psychologistName?: string | null,
  psychologistWhatsappName?: string | null,
) =>
  buildLectumWhatsappUrl({
    phone,
    psychologistName,
    psychologistWhatsappName,
    source: "profile",
  });

const isSelfProfessionalAction = (authId: string | null | undefined, psychologistId: string) =>
  Boolean(authId && authId === psychologistId);

const toContactResponse = (
  psychologist: {
    id: string;
    name: string | null;
    psychologist_profile?: {
      professional_first_name?: string | null;
      professional_last_name?: string | null;
    } | null;
  },
  psychologistPhone: string,
  contactRequestId: string | null,
): DirectoryPsychologistContactResponse => {
  const displayName = buildProfessionalFullDisplayName({
    fallbackName: psychologist.name,
    firstName: psychologist.psychologist_profile?.professional_first_name,
    lastName: psychologist.psychologist_profile?.professional_last_name,
  });
  const whatsappDisplayName = getProfessionalWhatsappDisplayName({
    fallbackName: displayName,
    firstName: psychologist.psychologist_profile?.professional_first_name,
  });

  return {
    contact_request_id: contactRequestId,
    psychologist_id: psychologist.id,
    tracked: Boolean(contactRequestId),
    whatsapp_url: toWhatsAppUrl(psychologistPhone, displayName, whatsappDisplayName) ?? "",
  };
};

export class ContactRepository implements IContactRepository {
  async registerClick(data: IContactClickDTO): Promise<ContactRepositoryResult> {
    const psychologist = await prisma.user.findFirst({
      where: {
        id: data.p.id,
        role: "psicologo",
        active: true,
        deleted: false,
        psychologist_profile: {
          is: {
            published: true,
            deleted: false,
          },
        },
      },
      select: {
        id: true,
        name: true,
        psychologist_profile: {
          select: {
            professional_first_name: true,
            professional_last_name: true,
            whatsapp: true,
          },
        },
      },
    });

    const profile = psychologist?.psychologist_profile;

    if (!psychologist || !profile) {
      return {
        ok: false,
        reason: "not_found",
      };
    }

    if (!profile.whatsapp) {
      return {
        ok: false,
        reason: "whatsapp_unavailable",
      };
    }

    const psychologistPhone = normalizePhone(profile.whatsapp);

    if (!psychologistPhone) {
      return {
        ok: false,
        reason: "whatsapp_unavailable",
      };
    }

    const actorId = data.auth?.id ?? null;

    if (
      isSelfProfessionalAction(actorId, psychologist.id) ||
      !(await allowsInternalMeasurement(data.b?.measurement_allowed, actorId))
    ) {
      return {
        ok: true,
        data: toContactResponse(psychologist, psychologistPhone, null),
      };
    }

    const occurredAt = new Date();
    const origin = await resolveVideoContactOrigin({
      userId: actorId,
      visitorId: data.b?.visitor_id,
      professionalId: psychologist.id,
      confirmed: data.b?.contact_confirmed === true,
      exposureId: data.b?.distribution_exposure_id,
      fromProfile: data.b?.distribution_from_profile,
      occurredAt,
    });
    const createContact = async (tx: Prisma.TransactionClient) =>
      tx.contact_request.create({
        data: {
          ...(await retainVideoContactOrigin(tx, origin)),
          createdAt: occurredAt,
          user_id: actorId,
          visitor_key: hashWhatsappVisitor(data.b?.visitor_id),
          psychologist_id: psychologist.id,
          channel: "whatsapp",
          distribution_confirmed: data.b?.contact_confirmed === true,
        },
        select: {
          id: true,
        },
      });
    const contact =
      origin || data.b?.muse_snapshot
        ? await prisma.$transaction((tx) =>
            canonicalContact(
              tx,
              {
                raw: data.b?.muse_snapshot,
                guestToken: data.b?.muse_guest_token,
                visitorId: data.b?.visitor_id,
                professionalId: psychologist.id,
                actorId,
                allowed: true,
                traffic: data.museTraffic,
              },
              () => createContact(tx),
            ),
          )
        : await createContact(prisma);
    if (contact.id && data.b?.contact_confirmed === true)
      void recordDistributionContactSafely(contact.id);
    return {
      ok: true,
      data: {
        ...toContactResponse(psychologist, psychologistPhone, contact.id),
        muse_smoke: "smoke" in contact && contact.smoke === true,
      },
    };
  }

  async create(data: IContactDTO): Promise<ContactRepositoryResult> {
    // Operational smoke is deliberately supported only on contact-click; never write a phone/profile.
    if (data.b.muse_snapshot) {
      try {
        const ticketId = JSON.parse(data.b.muse_snapshot).ticket_id;
        if (typeof ticketId === "string") return { ok: false, reason: "not_found" };
      } catch {
        return { ok: false, reason: "not_found" };
      }
    }
    const patientPhone = normalizePhone(data.b.patient_phone);

    if (!patientPhone) {
      return {
        ok: false,
        reason: "patient_phone_invalid",
      };
    }

    const psychologist = await prisma.user.findFirst({
      where: {
        id: data.p.id,
        role: "psicologo",
        active: true,
        deleted: false,
        psychologist_profile: {
          is: {
            published: true,
            deleted: false,
          },
        },
      },
      select: {
        id: true,
        name: true,
        psychologist_profile: {
          select: {
            professional_first_name: true,
            professional_last_name: true,
            whatsapp: true,
          },
        },
      },
    });

    const profile = psychologist?.psychologist_profile;

    if (!psychologist || !profile) {
      return {
        ok: false,
        reason: "not_found",
      };
    }

    if (!profile.whatsapp) {
      return {
        ok: false,
        reason: "whatsapp_unavailable",
      };
    }

    const psychologistPhone = normalizePhone(profile.whatsapp);

    if (!psychologistPhone) {
      return {
        ok: false,
        reason: "whatsapp_unavailable",
      };
    }

    const actorId = data.auth?.id ?? null;

    if (isSelfProfessionalAction(actorId, psychologist.id)) {
      return {
        ok: true,
        data: toContactResponse(psychologist, psychologistPhone, null),
      };
    }

    const distributionConfirmed =
      data.b.contact_confirmed === true &&
      (await allowsInternalMeasurement(data.b.measurement_allowed, actorId));
    const occurredAt = new Date();
    const origin = await resolveVideoContactOrigin({
      userId: actorId,
      visitorId: data.b.visitor_id,
      professionalId: psychologist.id,
      confirmed: distributionConfirmed,
      exposureId: data.b.distribution_exposure_id,
      fromProfile: data.b.distribution_from_profile,
      occurredAt,
    });
    const contact = await prisma.$transaction(async (tx) => {
      if (data.auth?.role === "paciente" && actorId) {
        await tx.patient_profile.updateMany({
          where: {
            user_id: actorId,
            deleted: false,
          },
          data: {
            phone: patientPhone,
          },
        });
      }

      return canonicalContact(
        tx,
        {
          raw: data.b.muse_snapshot,
          guestToken: data.b.muse_guest_token,
          visitorId: data.b.visitor_id,
          professionalId: psychologist.id,
          actorId,
          allowed: distributionConfirmed,
          traffic: data.museTraffic,
        },
        async () =>
          tx.contact_request.create({
            data: {
              ...(await retainVideoContactOrigin(tx, origin)),
              createdAt: occurredAt,
              user_id: actorId,
              visitor_key: hashWhatsappVisitor(data.b.visitor_id),
              psychologist_id: psychologist.id,
              channel: "whatsapp",
              distribution_confirmed: distributionConfirmed,
            },
            select: {
              id: true,
            },
          }),
      );
    });

    if (contact.id && distributionConfirmed) void recordDistributionContactSafely(contact.id);
    return {
      ok: true,
      data: {
        ...toContactResponse(psychologist, psychologistPhone, contact.id),
        muse_smoke: "smoke" in contact && contact.smoke === true,
      },
    };
  }
}
