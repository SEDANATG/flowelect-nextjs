import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse, AuthTokens, Election, Candidate, ElectionResults, UserProfile, Constituency, Country, DownloadResource } from '@/types';

// All API calls go through Next.js proxy (/api/hcte/*) -> WordPress
// This hides the real backend URL from the browser
const API_BASE_URL = '/api/hcte';

class HCTEApi {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 10000, // 10s max per request
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor kept for future cross-cutting headers.
    this.client.interceptors.request.use((config: InternalAxiosRequestConfig) => config);

    // Response interceptor: handle 401 with httpOnly cookie refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        const requestUrl = String(originalRequest?.url || '');

        if (
          error.response?.status === 401 &&
          !originalRequest._retry &&
          !requestUrl.includes('/auth/refresh') &&
          !requestUrl.includes('/auth/logout')
        ) {
          originalRequest._retry = true;

          try {
            const newTokens = await this.refreshToken();
            if (newTokens) {
              return this.client(originalRequest);
            }
          } catch {
            this.clearTokens();
          }
        }

        return Promise.reject(error);
      }
    );
  }

  // ---- Auth ----

  async requestOtp(hcteCode: string, checkOnly = false, channel?: 'sms' | 'whatsapp'): Promise<ApiResponse<null> & { masked_phone?: string; hcte_code?: string; channel?: string; whatsapp_number?: string; consent_message?: string; await_consent?: boolean; await_user_message?: boolean; dev_code?: string; needs_migration?: boolean; old_hcte_code?: string }> {
    // Detect if input is a phone number (starts with +) or an HCTE code
    const isPhone = hcteCode.startsWith('+') || /^\d{8,}$/.test(hcteCode);
    const payload: Record<string, unknown> = isPhone ? { phone: hcteCode } : { hcte_code: hcteCode };
    if (checkOnly) payload.check_only = true;
    if (channel) payload.channel = channel;
    const { data } = await this.client.post('/auth/request-otp', payload);
    return data;
  }

  async verifyOtp(hcteCode: string, otp: string): Promise<AuthTokens> {
    // Detect if input is a phone number (starts with +) or an HCTE code
    const isPhone = hcteCode.startsWith('+') || /^\d{8,}$/.test(hcteCode);
    const payload = isPhone ? { phone: hcteCode, otp } : { hcte_code: hcteCode, otp };
    const { data } = await this.client.post('/auth/verify-otp', payload);
    return data;
  }

  async refreshToken(): Promise<AuthTokens | null> {
    const { data } = await this.client.post('/auth/refresh', {});
    if (data.success) return data;

    return null;
  }

  clearTokens(): void {
    void this.client.post('/auth/logout', {}).catch(() => undefined);
  }

  isAuthenticated(): boolean {
    return false;
  }

  // ---- Elections ----

  async getElections(): Promise<ApiResponse<Election[]>> {
    const { data } = await this.client.get('/elections');
    return data;
  }

  async getElection(id: number): Promise<ApiResponse<Election>> {
    const { data } = await this.client.get(`/elections/${id}`);
    return data;
  }

  async getCandidates(electionId: number, roundId?: number): Promise<ApiResponse<Candidate[]>> {
    const params = roundId ? { round_id: roundId } : {};
    const { data } = await this.client.get(`/elections/${electionId}/candidates`, { params });
    return data;
  }

  async getResults(electionId: number, roundId?: number): Promise<ApiResponse<ElectionResults>> {
    const params = roundId ? { round_id: roundId } : {};
    const { data } = await this.client.get(`/elections/${electionId}/results`, { params });
    return data;
  }

  async castVote(electionId: number, candidateId: number, roundId: number): Promise<ApiResponse<{ vote_hash: string }>> {
    const { data } = await this.client.post(`/elections/${electionId}/vote`, {
      candidate_id: candidateId,
      round_id: roundId,
    });
    return data;
  }

  // ---- Profile ----

  async getProfile(): Promise<ApiResponse<UserProfile>> {
    const { data } = await this.client.get('/profile');
    return data;
  }

  // ---- Reference Data ----

  async getConstituencies(): Promise<ApiResponse<Constituency[]>> {
    const { data } = await this.client.get('/constituencies');
    return data;
  }

  async getConstituencyByCountry(iso: string): Promise<ApiResponse<Constituency>> {
    const { data } = await this.client.get(`/constituencies/by-country/${encodeURIComponent(iso.toUpperCase())}`);
    return data;
  }

  async getCountries(): Promise<ApiResponse<Country[]>> {
    const { data } = await this.client.get('/countries');
    // Decode HTML entities in country names (e.g. "Côte d\&#039;Ivoire" → "Côte d'Ivoire")
    if (data.success && data.data) {
      const decode = (s: string): string => {
        if (typeof document !== 'undefined') {
          // SECURITY: Use DOMParser instead of innerHTML to avoid XSS if backend returns malicious strings
          const parser = new DOMParser();
          const doc = parser.parseFromString(`<!DOCTYPE html><body>${s.replace(/\\/g, '')}</body>`, 'text/html');
          return doc.body?.textContent || '';
        }
        return s.replace(/\\?&#039;/g, "'").replace(/\\?&amp;/g, '&').replace(/\\?&quot;/g, '"').replace(/\\?&lt;/g, '<').replace(/\\?&gt;/g, '>');
      };
      data.data = data.data.map((c: Country) => ({
        ...c,
        name: c.name ? decode(c.name) : c.name,
        french_name: c.french_name ? decode(c.french_name) : c.french_name,
      }));
    }
    return data;
  }

  async searchCensus(query: string): Promise<ApiResponse<{
    census_code: string;
    name: string;
    lastname: string;
    firstname: string;
    masked_phone: string;
    masked_email: string;
    has_phone: boolean;
    country: string;
    birthdate: string;
    genre: string;
    hcte_2026: boolean;
  }>> {
    const { data } = await this.client.post('/census/search', { query });
    return data;
  }

  // getStats() withdrawn — the /stats endpoint was removed server-side
  // because it exposed aggregate platform counters publicly. Re-add as an
  // authenticated admin-only route if we need them in a dashboard.

  async registrationRequestOtp(phone: string, channel: 'sms' | 'whatsapp' = 'sms'): Promise<ApiResponse<null> & { whatsapp_number?: string; consent_message?: string; await_consent?: boolean; await_user_message?: boolean }> {
    const { data } = await this.client.post('/registration/request-otp', { phone, channel });
    return data;
  }

  async checkConsentStatus(params: { phone?: string; hcte_code?: string; consent_uuid?: string }): Promise<{ consented: boolean; otp_sent: boolean }> {
    const { data } = await this.client.post('/registration/consent-status', params);
    return data;
  }

  async checkWhatsAppOtpStatus(params: { phone?: string; hcte_code?: string }): Promise<{ consented: boolean; otp_sent: boolean }> {
    const { data } = await this.client.post('/auth/whatsapp-otp-status', params);
    return data;
  }

  async registrationVerifyOtp(phone: string, otp: string): Promise<ApiResponse<{ verified: boolean }>> {
    const { data } = await this.client.post('/registration/verify-otp', { phone, otp });
    return data;
  }

  async registrationComplete(formData: Record<string, string>): Promise<ApiResponse<{ hcte_id: string; hcte_pod_id: number; existing?: boolean }>> {
    const { data } = await this.client.post('/registration/complete', formData);
    return data;
  }

  // ---- Guides ----

  async getGuides(audience?: string) {
    const params = audience ? `?audience=${audience}` : '';
    const { data } = await this.client.get(`/guides${params}`);
    return data;
  }

  async getGuide(slug: string) {
    const { data } = await this.client.get(`/guides/${slug}`);
    return data;
  }

  // ---- Blog ----

  async getBlogPosts(page = 1, perPage = 9) {
    const { data } = await this.client.get(`/blog?page=${page}&per_page=${perPage}`);
    return data;
  }

  async getBlogPost(slug: string) {
    const { data } = await this.client.get(`/blog/${slug}`);
    return data;
  }

  // ---- Newsletter ----

  async subscribeNewsletter(email: string): Promise<ApiResponse<null>> {
    const { data } = await this.client.post('/newsletter/subscribe', { email });
    return data;
  }

  // ---- Candidature ----

  async verifyCandidature(hcteId: string, phone: string, otp: string) {
    const { data } = await this.client.post('/candidature/verify', { hcte_id: hcteId, phone, otp });
    return data;
  }

  async getCandidature(hcteCode: string): Promise<ApiResponse<Record<string, string>> & { completion?: number }> {
    const { data } = await this.client.get(`/candidature/${hcteCode}`);
    return data;
  }

  async saveCandidature(hcteCode: string, formData: Record<string, string>) {
    const { data } = await this.client.post(`/candidature/${hcteCode}`, formData);
    return data;
  }

  async listDocuments(hcteCode: string, folder?: string): Promise<{ success: boolean; data: Array<{
    id: number;
    document_type: string;
    file_name: string;
    file_size: number;
    mime_type: string;
    minio_key: string;
    status: string;
    uploaded_at: string;
  }> }> {
    const url = folder ? `/documents/${hcteCode}?folder=${encodeURIComponent(folder)}` : `/documents/${hcteCode}`;
    const { data } = await this.client.get(url);
    return data;
  }

  async deleteDocument(id: number) {
    const { data } = await this.client.delete(`/documents/${id}`);
    return data;
  }

  async getCandidatesByCirconscription(code: string): Promise<ApiResponse<Candidate[]>> {
    const { data } = await this.client.get(`/candidates/by-circonscription/${code}`);
    return data;
  }

  async getMenu(): Promise<ApiResponse<{
    id: number;
    title: string;
    url: string;
    target: string;
    type: string;
    parent: number;
    slug?: string;
    object_id?: number;
    internal: boolean;
  }[]>> {
    const { data } = await this.client.get('/menu');
    return data;
  }

  async getPage(slug: string): Promise<ApiResponse<{
    id: number;
    title: string;
    content: string;
    slug: string;
  }>> {
    const { data } = await this.client.get(`/pages/${slug}`);
    return data;
  }

  async getDownloads(): Promise<ApiResponse<{
    resources: DownloadResource[];
    categories: string[];
  }>> {
    const { data } = await this.client.get('/downloads');
    return data;
  }

  async getSettings(): Promise<ApiResponse<{
    org_name: string;
    default_election_id: number;
    inscription_closed?: boolean;
    candidature_closed?: boolean;
    phase_dates?: Record<string, { start: string; end: string }>;
    whatsapp_numbers: string[];
    support_emails: string[];
    support_phones: string[];
    rgpd_policy: string;
    geo_block_enabled?: boolean;
    blocked_countries?: string[];
  }>> {
    const { data } = await this.client.get('/settings/public');
    return data;
  }
}

export const api = new HCTEApi();
