export type ApiVariables = {
  /** The account whose data the request reads and changes. */
  userId: string;
  /** The signed-in user; differs from userId while an advisor manages a client's account. */
  sessionUserId: string;
  /** Set while an advisor manages a client's account. */
  advisorUserId: string;
  userRole: "member" | "admin";
  authMethod: "session" | "apiKey";
  apiKeyId: string;
  deviceTokenId: string;
  deviceTokenName: string;
  deviceTokenExpiresAt: Date;
};
