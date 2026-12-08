import {SupabaseClient} from "@supabase/supabase-js";
import {Database} from "@/lib/types";

export enum ClientType {
    SERVER = 'server',
    SPA = 'spa'

}

export class SassClient {
    private client: SupabaseClient<Database, "public", "public">;
    private clientType: ClientType;

    constructor(client: SupabaseClient<Database, "public", "public">, clientType: ClientType) {
        this.client = client;
        this.clientType = clientType;

    }

    async loginEmail(email: string, password: string) {
        return this.client.auth.signInWithPassword({
            email: email,
            password: password
        });
    }

    async registerEmail(email: string, password: string) {
        return this.client.auth.signUp({
            email: email,
            password: password
        });
    }

    async loginMagicLink(email: string, redirectTo: string) {
        return this.client.auth.signInWithOtp({
            email: email,
            options: {
                shouldCreateUser: false,
                emailRedirectTo: redirectTo,
            }
        });
    }

    async exchangeCodeForSession(code: string) {
        return this.client.auth.exchangeCodeForSession(code);
    }

    /**
     * Envia um código OTP de 6 dígitos por e-mail (login sem senha).
     * Usa o mesmo endpoint do magic link, mas a verificação é por código
     * digitado — sem PKCE, sem redirect, funciona em qualquer
     * navegador/dispositivo onde o usuário abrir o formulário.
     */
    async sendEmailOtp(email: string) {
        return this.client.auth.signInWithOtp({
            email: email,
            options: {
                shouldCreateUser: false,
            }
        });
    }

    /**
     * Valida o código OTP de 6 dígitos e estabelece a sessão no cliente.
     */
    async verifyEmailOtp(email: string, token: string) {
        return this.client.auth.verifyOtp({
            email: email,
            token: token,
            type: 'email',
        });
    }

    async resendVerificationEmail(email: string) {
        return this.client.auth.resend({
            email: email,
            type: 'signup'
        })
    }

    async logout() {
        const { error } = await this.client.auth.signOut({
            scope: 'local',
        });
        if (error) throw error;
        if(this.clientType === ClientType.SPA) {
            window.location.href = '/auth/login';
        }
    }

    getSupabaseClient() {
        return this.client;
    }


}
