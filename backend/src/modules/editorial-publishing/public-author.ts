type PublicAuthor = { id: string | null; name: string; avatar: string | null };
export const applyEditorialAuthor = <T extends PublicAuthor>(
  author: T,
  post: {
    id: string;
    anonymous: boolean;
    editorial_name?: string | null;
    editorial_avatar?: string | null;
    author: { deleted: boolean; role: string };
  },
): T => {
  if (
    post.anonymous ||
    post.author.deleted ||
    post.author.role !== "paciente" ||
    !post.editorial_name ||
    !post.editorial_avatar
  )
    return author;
  return {
    ...author,
    id: `editorial-${post.id}`,
    name: post.editorial_name,
    avatar: post.editorial_avatar,
  };
};
