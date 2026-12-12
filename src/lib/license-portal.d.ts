export interface PortalLookupInput {
  env?: Record<string, unknown>;
  paymentId?: string;
  email?: string;
  redeliver?: boolean;
}

export interface PortalLicenseView {
  licenseId: string;
  plan: string;
  seats: number;
  orgId: string;
  status: string;
  issuedAt: number;
  expiresAt: number;
  agentShieldKey: string | null;
  licenseJwt: string | null;
  email: string;
  paymentId: string;
}

export interface PortalLookupResult {
  status: number;
  body: {
    found: boolean;
    redelivered?: boolean;
    error?: string;
    license?: PortalLicenseView;
  };
}

export declare function handlePortalLookup(input: PortalLookupInput): Promise<PortalLookupResult>;
