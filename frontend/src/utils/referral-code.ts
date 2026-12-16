// Accept permanent legacy codes as well as first-name + four-character codes.
export const referralCodePattern = /^(?:[A-F0-9]{16}|[A-Z]{1,6}[A-HJ-NP-Z2-9]{4})$(?![\s\S])/i;
