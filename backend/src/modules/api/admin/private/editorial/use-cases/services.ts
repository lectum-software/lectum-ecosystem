import prisma from "@/infra/database/prisma";
import { EditorialError } from "@/modules/editorial-publishing/policy";
import { EditorialRepository } from "@/modules/editorial-publishing/repository";
import { publicFileKeyFromUrl, resolvePublicWebUrl } from "@/utils/public-origin";
import type {
  EditorialCancelDTO,
  EditorialImportDTO,
  EditorialListDTO,
} from "../DTOs/IEditorialDTO";

const repository = new EditorialRepository(prisma);
export const authorizeAdmin = (adminId: string) => repository.authorize(adminId);
export const importPosts = async (adminId: string, body: EditorialImportDTO) => {
  await repository.authorize(adminId);
  if (body.posts.some((post) => !publicFileKeyFromUrl(post.avatar_url, ["editorial/avatar/"])))
    throw new EditorialError("editorial_invalid");
  return repository.import(adminId, body.posts);
};
export const cancelPost = (adminId: string, body: EditorialCancelDTO) =>
  repository.cancel(adminId, body.source_id, body.revision);
export const listPosts = async (adminId: string, query: EditorialListDTO) => {
  const rows = await repository.list(adminId, query.after_id, query.source_id);
  return {
    items: rows.map((row) => ({
      ...row,
      published_url: row.post
        ? resolvePublicWebUrl(`/comunidades/${row.post.community.slug}/publicacao/${row.post.id}`)
        : null,
    })),
    next_cursor: rows.length === 100 ? rows[rows.length - 1].id : null,
  };
};
