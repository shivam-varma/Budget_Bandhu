/**
 * BudgetBandhu ML API Client
 * Connects frontend to Tanuj's FastAPI backend with all ML models
 * 
 * @author Tanuj
 * @date Jan 16, 2026
 */

import { apiClient, smartFetch } from './client';
import { mockData } from './mock-data';
import { ChatMessage } from '../types/chat';

// ===== API Configuration =====
const ML_API_BASE = process.env.NEXT_PUBLIC_ML_API_URL || 'http://localhost:8000';
const TRANSLATION_API = 'https://api.mymemory.translated.net/get';

// ===== Type Definitions =====

// User types (Mobile-First)
export interface User {
    id: string;           // Mobile number (12 digits: 91XXXXXXXXXX)
    mobile_number: string;
    name: string;
    email?: string;
    income: number;
    currency: string;
    created_at: string;
}

export interface UserCreateData {
    name: string;
    mobile_number: string;  // 12-digit format: 91XXXXXXXXXX
    password: string;
    income?: number;
}

// Translation types
export interface TranslationResult {
    translatedText: string;
    detectedLanguage?: string;
}

// OCR types  
export interface OCRResult {
    amount?: number;
    description?: string;
    date?: string;
    merchant?: string;
    rawText: string;
}

// Transaction types
export interface Transaction {
    id: string;
    user_id: string;
    date: string;
    amount: number;
    description: string;
    type: 'debit' | 'credit';
    category: string;
    category_confidence: number;
    is_anomaly: boolean;
    anomaly_severity: 'normal' | 'low' | 'medium' | 'high';
    notes?: string;
    created_at: string;
}

export interface TransactionUpload {
    date: string;
    amount: number;
    description: string;
    type?: 'debit' | 'credit';
    category?: string;
    notes?: string;
}

export interface TransactionStats {
    total_transactions: number;
    total_anomalies: number;
    anomaly_rate: number;
    category_breakdown: Record<string, { total: number; count: number }>;
}

// Dashboard types
export interface DashboardData {
    user: {
        id: string;
        name: string;
        income: number;
    };
    stats: {
        current_balance: number;
        month_spent: number;
        month_saved: number;
        savings_rate: number;
        financial_score: number;
        total_transactions: number;
    };
    category_breakdown: Record<string, { total: number; count: number }>;
    anomalies: {
        count: number;
        rate: number;
    };
    insights: Insight[];
    forecast: {
        horizon: string;
        predicted_savings: number;
        confidence: number;
    } | null;
    budget_summary: {
        total_allocated: number;
        total_spent: number;
    } | null;
    goals_summary: {
        total: number;
        total_saved: number;
        total_target: number;
    };
}

export interface Insight {
    type: string;
    title: string;
    description: string;
    severity: 'info' | 'success' | 'warning' | 'error';
    icon: string;
}

// Budget types
export interface BudgetAllocation {
    category: string;
    allocated: number;
    spent: number;
}

export interface Budget {
    id: string;
    user_id: string;
    total_income: number;
    allocations: BudgetAllocation[];
    savings_target: number;
    current_savings: number;
}

export interface BudgetRecommendation {
    category: string;
    current_allocation: number;
    actual_spent: number;
    recommended: number;
    multiplier: number;
    change: 'increase' | 'decrease' | 'maintain';
    reason: string;
}

// Goal types
export interface Goal {
    id: string;
    user_id: string;
    name: string;
    icon: string;
    target: number;
    current: number;
    deadline: string;
    priority: 'low' | 'medium' | 'high';
    color: string;
    progress_percentage: number;
    remaining: number;
    on_track: boolean;
    eta_days: number | null;
    milestones: Array<{ amount: number; reached: boolean; date: string | null }>;
}

export interface GoalCreate {
    user_id: string;
    name: string;
    icon?: string;
    target: number;
    deadline: string;
    priority?: 'low' | 'medium' | 'high';
    color?: string;
}

// Gamification types
export interface LevelInfo {
    level: number;
    current_xp: number;
    xp_to_next_level: number;
    title: string;
}

export interface Badge {
    id: string;
    name: string;
    description: string;
    icon: string;
    unlocked: boolean;
    unlocked_at: string | null;
    trigger_description: string;
}

export interface Gamification {
    id: string;
    user_id: string;
    level_info: LevelInfo;
    total_xp: number;
    badges: Badge[];
    challenges_completed: number;
    streak_days: number;
}

// ===== API Functions =====

/**
 * ML API Client - connects to FastAPI backend
 */
export const mlApi = {
    // ===== USER ENDPOINTS =====
    user: {
        register: async (data: UserCreateData): Promise<User> => {
            // Map frontend fields to backend expected fields
            const payload = {
                name: data.name,
                password: data.password,
                mobile: data.mobile_number,
                income: data.income || 50000 // Default to 50k if not specified
            };
            const res = await fetch(`${ML_API_BASE}/api/v1/user/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        login: async (mobile_number: string, password: string): Promise<{ message: string; user: User }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/user/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mobile: mobile_number, password }),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getProfile: async (userId: string): Promise<User> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/user/${userId}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        updateIncome: async (userId: string, income: number): Promise<{ message: string }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/user/${userId}/income?income=${income}`, {
                method: 'PUT',
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },
    },

    // ===== TRANSACTION ENDPOINTS =====
    transactions: {
        add: async (userId: string, transaction: TransactionUpload): Promise<{
            transaction_id: string;
            category: string;
            is_anomaly: boolean;
            anomaly_severity: string;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/transactions?user_id=${userId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(transaction),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        addBulk: async (userId: string, transactions: TransactionUpload[]): Promise<{
            inserted_count: number;
            categorization_stats: Record<string, number>;
            anomaly_stats: Record<string, number>;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/transactions/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId, transactions }),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        uploadCsv: async (userId: string, file: File): Promise<{
            inserted_count: number;
            categorization_stats: Record<string, number>;
            anomaly_stats: Record<string, number>;
        }> => {
            const formData = new FormData();
            formData.append('file', file);

            const res = await fetch(`${ML_API_BASE}/api/v1/transactions/upload-csv?user_id=${userId}`, {
                method: 'POST',
                body: formData,
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getAll: async (userId: string, options?: {
            limit?: number;
            skip?: number;
            category?: string;
            anomaliesOnly?: boolean;
        }): Promise<Transaction[]> => {
            const params = new URLSearchParams();
            if (options?.limit) params.set('limit', options.limit.toString());
            if (options?.skip) params.set('skip', options.skip.toString());
            if (options?.category) params.set('category', options.category);
            if (options?.anomaliesOnly) params.set('anomalies_only', 'true');

            const res = await fetch(`${ML_API_BASE}/api/v1/transactions/${userId}?${params}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getStats: async (userId: string): Promise<TransactionStats> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/transactions/${userId}/stats`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getAnomalies: async (userId: string): Promise<Transaction[]> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/transactions/${userId}/anomalies`);
            return res.json();
        },
    },

    // ===== DASHBOARD ENDPOINT =====
    dashboard: {
        get: async (userId: string): Promise<DashboardData> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/dashboard/${userId}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getSpendingTrend: async (userId: string, days: number = 30): Promise<Array<{ date: string; amount: number }>> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/dashboard/${userId}/spending-trend?days=${days}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },
    },

    // ===== BUDGET ENDPOINTS =====
    budget: {
        get: async (userId: string): Promise<Budget> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/budget/${userId}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        update: async (userId: string, budget: {
            total_income: number;
            allocations: Array<{ category: string; allocated: number; spent?: number }>;
        }): Promise<{ message: string; total_allocated: number }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/budget/${userId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...budget, user_id: userId }),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getRecommendations: async (userId: string): Promise<{
            user_id: string;
            recommendations: BudgetRecommendation[];
            total_savings_potential: number;
            method: string;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/budget/${userId}/recommend`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        submitFeedback: async (userId: string, category: string, feedback: 'accepted' | 'rejected'): Promise<{ message: string }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/budget/${userId}/feedback?category=${category}&feedback=${feedback}`, {
                method: 'POST',
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        reset: async (userId: string): Promise<{ message: string; allocations: BudgetAllocation[] }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/budget/${userId}/reset`, {
                method: 'POST',
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },
    },

    // ===== GOALS ENDPOINTS =====
    goals: {
        getAll: async (userId: string): Promise<Goal[]> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/goals/${userId}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        create: async (goal: GoalCreate): Promise<{ goal_id: string; name: string; target: number }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/goals`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(goal),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        contribute: async (goalId: string, amount: number): Promise<{
            new_current: number;
            progress_percentage: number;
            milestones_reached: number[];
            is_complete: boolean;
            xp_earned: number;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/goals/${goalId}/contribute`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ amount }),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getEta: async (goalId: string): Promise<{
            eta_days: number | null;
            days_until_deadline: number;
            on_track: boolean | null;
            message: string;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/goals/${goalId}/eta`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        delete: async (goalId: string): Promise<{ message: string }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/goals/${goalId}`, {
                method: 'DELETE',
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },
    },

    // ===== GAMIFICATION ENDPOINTS =====
    gamification: {
        get: async (userId: string): Promise<Gamification> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/gamification/${userId}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        addXp: async (userId: string, amount: number, reason: string): Promise<{
            new_total_xp: number;
            level_info: LevelInfo;
            leveled_up: boolean;
            new_level: number | null;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/gamification/${userId}/xp?amount=${amount}&reason=${reason}`, {
                method: 'POST',
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        checkBadges: async (userId: string): Promise<{
            checked: number;
            newly_unlocked: Array<{ id: string; name: string; icon: string }>;
            xp_earned: number;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/gamification/${userId}/check-badges`, {
                method: 'POST',
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },

        getLeaderboard: async (userId: string, limit: number = 10): Promise<{
            leaderboard: Array<{
                rank: number;
                user_id: string;
                name: string;
                total_xp: number;
                level: number;
                is_current_user: boolean;
            }>;
            user_rank: { rank: number; total_xp: number; level: number } | null;
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/gamification/leaderboard/${userId}?limit=${limit}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },
    },

    // ===== HEALTH CHECK =====
    health: async (): Promise<{
        status: string;
        version: string;
        database: string;
        agent_available: boolean;
        ml_components: Record<string, string>;
    }> => {
        const res = await fetch(`${ML_API_BASE}/health`);
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    // ===== AI CHAT =====
    chat: {
        send: async (userId: string, query: string, sessionId?: string): Promise<{
            response: string;
            session_id: string;
            confidence: number;
            context_used: {
                episodic_count: number;
                semantic_count: number;
            };
        }> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    query,
                    session_id: sessionId
                }),
            });
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },
        getHistory: async (userId: string): Promise<ChatMessage[]> => {
            const res = await fetch(`${ML_API_BASE}/api/v1/chat/history/${userId}`);
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        },
    },

    // ===== TRANSLATION SERVICE (Google Unofficial) =====
    translate: {
        /**
         * Translate text using unofficial Google Translate API
         * @param text - Text to translate
         * @param targetLang - Target language code (hi, mr, ta, te, bn, gu, kn, ml, pa, en)
         * @param sourceLang - Source language (auto for auto-detect)
         */
        text: async (text: string, targetLang: string = 'hi', sourceLang: string = 'auto'): Promise<TranslationResult> => {
            try {
                const encodedText = encodeURIComponent(text);
                const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodedText}`;

                const res = await fetch(url);
                if (!res.ok) throw new Error('Translation failed');

                const data = await res.json();
                // Response format: [[["translated text","original text",null,null,1]],null,"en"]
                const translatedText = data[0]?.map((item: any[]) => item[0]).join('') || text;
                const detectedLanguage = data[2] || sourceLang;

                return { translatedText, detectedLanguage };
            } catch (error) {
                console.error('[Translation] Error:', error);
                return { translatedText: text, detectedLanguage: 'unknown' };
            }
        },

        // Supported Indian languages
        languages: [
            { code: 'hi', name: 'हिंदी (Hindi)' },
            { code: 'mr', name: 'मराठी (Marathi)' },
            { code: 'ta', name: 'தமிழ் (Tamil)' },
            { code: 'te', name: 'తెలుగు (Telugu)' },
            { code: 'bn', name: 'বাংলা (Bengali)' },
            { code: 'gu', name: 'ગુજરાતી (Gujarati)' },
            { code: 'kn', name: 'ಕನ್ನಡ (Kannada)' },
            { code: 'ml', name: 'മലയാളം (Malayalam)' },
            { code: 'pa', name: 'ਪੰਜਾਬੀ (Punjabi)' },
            { code: 'en', name: 'English' },
        ],
    },

    // ===== OCR SERVICE (Receipt/Bill Scanning) =====
    ocr: {
        /**
         * Process receipt/bill image and extract transaction data
         * Uses backend OCR endpoint
         */
        scanReceipt: async (imageFile: File): Promise<OCRResult> => {
            const formData = new FormData();
            formData.append('image', imageFile);

            try {
                const res = await fetch(`${ML_API_BASE}/api/v1/ocr/scan-receipt`, {
                    method: 'POST',
                    body: formData,
                });

                if (!res.ok) {
                    // Fallback: Return empty result if OCR endpoint not available
                    console.warn('[OCR] Endpoint not available, using fallback');
                    return { rawText: 'OCR service unavailable' };
                }

                return res.json();
            } catch (error) {
                console.error('[OCR] Error:', error);
                return { rawText: 'OCR failed' };
            }
        },

        /**
         * Extract amount from text (client-side fallback)
         */
        extractAmount: (text: string): number | null => {
            // Match Indian currency patterns: ₹1,234.56 or Rs. 1234 or INR 1,234
            const patterns = [
                /₹\s*([\d,]+(?:\.\d{2})?)/,
                /Rs\.?\s*([\d,]+(?:\.\d{2})?)/i,
                /INR\s*([\d,]+(?:\.\d{2})?)/i,
                /Total[:\s]*([\d,]+(?:\.\d{2})?)/i,
                /Amount[:\s]*([\d,]+(?:\.\d{2})?)/i,
            ];

            for (const pattern of patterns) {
                const match = text.match(pattern);
                if (match) {
                    return parseFloat(match[1].replace(/,/g, ''));
                }
            }
            return null;
        },
    },
};
