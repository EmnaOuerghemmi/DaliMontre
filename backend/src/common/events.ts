/** Événements métier internes. Les modules émetteurs ignorent qui les écoute. */
export const Events = {
  UserRegistered: 'user.registered',
  PasswordResetRequested: 'user.password-reset-requested',
  OrderStatusChanged: 'order.status-changed',
  CommunityReported: 'community.reported',
} as const;

export interface UserRegisteredEvent {
  userId: string;
}
export interface PasswordResetRequestedEvent {
  userId: string;
  resetId: string;
  token: string;
}
export interface OrderStatusChangedEvent {
  historyId: string;
}
export interface CommunityReportedEvent {
  reportId: string;
}
