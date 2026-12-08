/** One Meta event id per order, shared by browser and server so Meta can de-duplicate the order's Purchase events. */
export const purchaseEventId = (orderId: string) => `purchase-${orderId}`;
