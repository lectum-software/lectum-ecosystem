export const normalizeCpf = (value?: string | null) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits || null;
};

export const calcCpfDigit = (base: string, factor: number) => {
  const sum = base
    .split("")
    .reduce((total, digit, index) => total + Number(digit) * (factor - index), 0);
  const rest = (sum * 10) % 11;
  return rest === 10 ? 0 : rest;
};

export const isValidCpf = (value?: string | null) => {
  const cpf = normalizeCpf(value);
  if (!cpf) return true;
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
  return (
    calcCpfDigit(cpf.slice(0, 9), 10) === Number(cpf[9]) &&
    calcCpfDigit(cpf.slice(0, 10), 11) === Number(cpf[10])
  );
};
