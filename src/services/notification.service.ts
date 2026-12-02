// Serviço de Notificações - Integração com provedores externos
// Configure as variáveis de ambiente para habilitar cada canal

export interface NotificacaoPayload {
  titulo: string;
  mensagem: string;
  destinatario: {
    nome?: string;
    email?: string;
    telefone?: string;
    pushToken?: string;
  };
  dados?: Record<string, unknown>;
}

export class NotificationService {
  // Enviar Push Notification (Firebase/Expo)
  async enviarPush(payload: NotificacaoPayload): Promise<boolean> {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!projectId || !clientEmail || !privateKey || !payload.destinatario.pushToken) {
      console.log('Push notification não configurada ou token ausente');
      return false;
    }

    try {
      // Aqui você usaria firebase-admin ou expo-server-sdk
      // Exemplo com fetch para FCM HTTP v1:
      /*
      const accessToken = await this.getFirebaseAccessToken(clientEmail, privateKey);
      const response = await fetch(
        `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token: payload.destinatario.pushToken,
              notification: {
                title: payload.titulo,
                body: payload.mensagem,
              },
              data: payload.dados ? JSON.stringify(payload.dados) : undefined,
            },
          }),
        }
      );
      return response.ok;
      */
      console.warn('Envio push não implementado');
      return false;
    } catch (error) {
      console.error('Erro ao enviar push:', error);
      return false;
    }
  }

  // Enviar Email (SendGrid)
  async enviarEmail(payload: NotificacaoPayload): Promise<boolean> {
    const apiKey = process.env.SENDGRID_API_KEY;
    const fromEmail = process.env.SENDGRID_FROM_EMAIL;

    if (!apiKey || !fromEmail || !payload.destinatario.email) {
      console.log('Email não configurado ou destinatário sem email');
      return false;
    }

    try {
      /*
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{
            to: [{ email: payload.destinatario.email, name: payload.destinatario.nome }],
            subject: payload.titulo,
          }],
          from: { email: fromEmail, name: 'Portaria Condomínio' },
          content: [{
            type: 'text/plain',
            value: payload.mensagem,
          }],
        }),
      });
      return response.ok;
      */
      console.warn('Envio de email não implementado');
      return false;
    } catch (error) {
      console.error('Erro ao enviar email:', error);
      return false;
    }
  }

  // Enviar SMS (Twilio)
  async enviarSMS(payload: NotificacaoPayload): Promise<boolean> {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !fromNumber || !payload.destinatario.telefone) {
      console.log('SMS não configurado ou destinatário sem telefone');
      return false;
    }

    try {
      /*
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            'Authorization': 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            To: payload.destinatario.telefone,
            From: fromNumber,
            Body: `${payload.titulo}: ${payload.mensagem}`,
          }),
        }
      );
      return response.ok;
      */
      console.warn('Envio de SMS não implementado');
      return false;
    } catch (error) {
      console.error('Erro ao enviar SMS:', error);
      return false;
    }
  }

  // Enviar WhatsApp (Twilio WhatsApp ou outro provider)
  async enviarWhatsApp(payload: NotificacaoPayload): Promise<boolean> {
    const apiUrl = process.env.WHATSAPP_API_URL;
    const apiToken = process.env.WHATSAPP_API_TOKEN;

    if (!apiUrl || !apiToken || !payload.destinatario.telefone) {
      console.log('WhatsApp não configurado ou destinatário sem telefone');
      return false;
    }

    try {
      /*
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: payload.destinatario.telefone,
          type: 'text',
          text: { body: `${payload.titulo}\n\n${payload.mensagem}` },
        }),
      });
      return response.ok;
      */
      console.warn('Envio de WhatsApp não implementado');
      return false;
    } catch (error) {
      console.error('Erro ao enviar WhatsApp:', error);
      return false;
    }
  }

  // Enviar por múltiplos canais (tenta em ordem de prioridade)
  async enviarMultiCanal(payload: NotificacaoPayload, canais: ('PUSH' | 'EMAIL' | 'SMS' | 'WHATSAPP')[]): Promise<{
    sucesso: boolean;
    canalUsado?: string;
    erros: Record<string, string>;
  }> {
    const erros: Record<string, string> = {};

    for (const canal of canais) {
      let sucesso = false;

      switch (canal) {
        case 'PUSH':
          sucesso = await this.enviarPush(payload);
          break;
        case 'EMAIL':
          sucesso = await this.enviarEmail(payload);
          break;
        case 'SMS':
          sucesso = await this.enviarSMS(payload);
          break;
        case 'WHATSAPP':
          sucesso = await this.enviarWhatsApp(payload);
          break;
      }

      if (sucesso) {
        return { sucesso: true, canalUsado: canal, erros };
      } else {
        erros[canal] = 'Falha no envio';
      }
    }

    return { sucesso: false, erros };
  }

  // Helper para obter access token do Firebase (se usando FCM)
  private async getFirebaseAccessToken(clientEmail: string, privateKey: string): Promise<string> {
    // Implementação com google-auth-library
    // const { GoogleAuth } = require('google-auth-library');
    // const auth = new GoogleAuth({
    //   credentials: { client_email: clientEmail, private_key: privateKey },
    //   scopes: 'https://www.googleapis.com/auth/firebase.messaging',
    // });
    // const client = await auth.getClient();
    // const token = await client.getAccessToken();
    // return token.token || '';
    return '';
  }
}

export const notificationService = new NotificationService();
