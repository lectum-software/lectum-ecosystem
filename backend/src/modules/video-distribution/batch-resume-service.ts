import { type BatchInput, selectNextBatch } from "./batch-policy";
import type {
  ContactedProfessionalsRepository,
  DistributionViewer,
} from "./contacted-professionals-repository";

export class DistributionBatchResume {
  constructor(private readonly contacts: Pick<ContactedProfessionalsRepository, "list">) {}

  async next(viewer: DistributionViewer, input: Omit<BatchInput, "contactedProfessionalIds">) {
    // The caller supplies server-validated funnel observations, not arbitrary client progress.
    const contacts = await this.contacts.list(
      viewer,
      input.professionals.map((professional) => professional.id),
    );
    return selectNextBatch({
      ...input,
      professionals: contacts.permitted
        ? input.professionals
        : input.professionals.map((professional) => ({
            ...professional,
            videos: professional.videos.map((video) => ({ ...video, history: undefined })),
          })),
      // Refusal must not reuse behavioral progress supplied by a stale session.
      previous: contacts.permitted ? input.previous : [],
      learnedCommunitySlugs: contacts.permitted ? input.learnedCommunitySlugs : [],
      seenVideoIds: contacts.permitted ? input.seenVideoIds : new Set(),
      skippedVideoIds: contacts.permitted ? input.skippedVideoIds : new Set(),
      contactedProfessionalIds: contacts.professionalIds,
    });
  }
}
