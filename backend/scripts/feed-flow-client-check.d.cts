export function checkFrontendFeedFlow(input: {
  origin: string;
  token: string;
  deviceId: string;
  visitorId: string;
  sessionId: string;
  stateId: string;
}): Promise<void>;
