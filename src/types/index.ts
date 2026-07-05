export interface Election {
  id: number;
  name: string;
  description: string;
  election_type: 'single_round' | 'multi_round';
  status: 'draft' | 'pending' | 'registration' | 'candidacy' | 'campaign' | 'voting' | 'counting' | 'closed';
  start_date: string;
  end_date: string;
  max_rounds: number;
  rounds?: ElectionRound[];
}

export interface ElectionRound {
  id: number;
  round_number: number;
  status: 'pending' | 'active' | 'counting' | 'closed';
  start_date: string;
  end_date: string;
  qualifying_count: number;
}

export interface Candidate {
  id: number;
  profile_id: number;
  hcte_id: string;
  last_name: string;
  first_name: string;
  picture: string;
  country_code: string;
  circonscription: string;
  occupation: string;
  description: string;
  list_position: number;
}

export interface CandidateResult {
  candidate_id: number;
  last_name: string;
  first_name: string;
  vote_count: number;
  percentage: number;
}

export interface ElectionResults {
  election_id: number;
  status: string;
  total_votes: number;
  results: CandidateResult[];
}

export interface UserProfile {
  hcte_code: string;
  phone: string;
  vote_available: boolean;
  candidate_status: boolean;
  last_name?: string;
  first_name?: string;
  birth_date?: string;
  email?: string;
  genre?: string;
  country_code?: string;
  votes: VoteRecord[];
}

export interface VoteRecord {
  election_id: number;
  round_id: number;
  hash: string;
  created: string;
}

export interface Constituency {
  id: number;
  name: string;
  code: string;
  seat: string;
}

export interface Country {
  id: number;
  name: string;
  french_name: string;
  iso_code: string;
  phone_code: string;
}

export interface DownloadResource {
  id: string;
  title: string;
  description: string;
  category: string;
  file_url: string;
  file_name: string;
  file_type: string;
  size: string;
  updated_at: string;
  featured?: boolean;
}

export interface AuthTokens {
  success: boolean;
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  message?: string;
  user?: {
    hcte_code: string;
    phone: string;
  };
}

export interface CandidatureData {
  id?: number;
  application_status: 'draft' | 'pending' | 'validated' | 'rejected';
  completion?: number;
  job_name?: string;
  hcte_id?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}
