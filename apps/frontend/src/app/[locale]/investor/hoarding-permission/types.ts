export interface Application {
  id: string;
  applicationNumber: string;
  ownerName: string;
  serviceType: string;
  locality: string;
  division: string;
  status?: string;
  createdDate?: string;
}

export interface HoardingPermissionPageState {
  view: 'cards' | 'applications';
  applications: Application[];
  isLoading: boolean;
  error?: string;
}
