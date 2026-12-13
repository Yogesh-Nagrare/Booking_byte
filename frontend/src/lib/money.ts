const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const withPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

/** The API stores prices in integer paise; this is the only place they become display text. */
export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return (Number.isInteger(rupees) ? whole : withPaise).format(rupees);
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}