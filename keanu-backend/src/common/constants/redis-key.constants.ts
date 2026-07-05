const PREFIX = 'keanu';

export const RedisTtl = {
  PROJECT_READ: 60_000,
  UNIT_READ: 60_000,
  OTP_CODE: 120,
  OTP_VERIFY_WINDOW: 1_800,
  OTP_RESEND_LOCK: 120,
  OTP_ATTEMPTS: 120,
  OAUTH_STATE: 600,
  PRESENCE: 600,
  GEO_IP: 86_400,
} as const;

export const RedisKeys = {
  projectBySlug: (slug: string) => `${PREFIX}:project:slug:${slug}`,
  projectAll: () => `${PREFIX}:project:list:all`,
  projectPrimary: () => `${PREFIX}:project:primary`,
  projectCountdown: (slug: string) => `${PREFIX}:project:countdown:${slug}`,
  villasList: (filterHash: string) => `${PREFIX}:unit:list:${filterHash}`,
  villasListPrefix: () => `${PREFIX}:unit:list:`,
  villaById: (id: string) => `${PREFIX}:unit:${id}`,
  otpCode: (email: string) => `${PREFIX}:otp:code:${email}`,
  otpMeta: (email: string) => `${PREFIX}:otp:meta:${email}`,
  otpVerified: (email: string) => `${PREFIX}:otp:verified:${email}`,
  otpThrottle: (email: string) => `${PREFIX}:otp:throttle:${email}`,
  oauthState: (state: string) => `${PREFIX}:oauth:state:${state}`,
  presenceUser: (userId: string) => `${PREFIX}:presence:user:${userId}`,
  geoIp: (ip: string) => `${PREFIX}:geo:ip:${ip}`,
} as const;
