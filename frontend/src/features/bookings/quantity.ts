/** Mirrors the API limit, which keeps totals inside a 32-bit integer. */
export const MAX_TICKETS_PER_BOOKING = 100;

export const maxTickets = (seatsAvailable: number): number =>
  Math.max(0, Math.min(seatsAvailable, MAX_TICKETS_PER_BOOKING));

export const clampQuantity = (quantity: number, max: number): number =>
  Math.max(1, Math.min(quantity, max));

/** Display total only. The server computes the real total from the price at booking time. */
export const bookingTotal = (unitPricePaise: number, quantity: number): number => unitPricePaise * quantity;