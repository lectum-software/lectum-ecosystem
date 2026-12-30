export function formatAcademicPeriod(value: {
  start_year?: string | null;
  graduation_year?: string | null;
  ongoing?: boolean;
}) {
  const end = value.ongoing ? "em andamento" : value.graduation_year;
  return [value.start_year, end].filter(Boolean).join(" – ");
}
