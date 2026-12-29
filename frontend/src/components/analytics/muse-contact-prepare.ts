type Ticket = { ticket_id: string; expires_at: string; smoke: boolean };
export async function prepareContactPayload(
  input: { raw: string; guest: string | null },
  ports: {
    allowed: () => boolean;
    guest: () => string | null;
    issue: () => Promise<Ticket | null>;
    now: () => number;
  },
) {
  if (!ports.allowed()) return null;
  const ticket = await ports.issue();
  if (
    !ticket ||
    !ports.allowed() ||
    input.guest !== ports.guest() ||
    !Number.isFinite(Date.parse(ticket.expires_at)) ||
    Date.parse(ticket.expires_at) <= ports.now()
  )
    return null;
  return {
    raw: JSON.stringify({ ...JSON.parse(input.raw), ticket_id: ticket.ticket_id }),
    guest: input.guest,
    smoke: ticket.smoke,
  };
}
