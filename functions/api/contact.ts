interface Env {
  RESEND_API_KEY: string;
}

interface ContactForm {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
}

// Rate limiting is handled at the Cloudflare WAF level (Security → WAF → Rate Limiting Rules).

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': 'https://screamjar.app',
  };

  try {
    const body = (await context.request.json()) as ContactForm;
    const { name, email, subject, message, website } = body;

    // Honeypot — bots fill hidden fields
    if (website) {
      return new Response(
        JSON.stringify({ success: true }),
        { status: 200, headers }
      );
    }

    if (!name || !email || !subject || !message) {
      return new Response(
        JSON.stringify({ error: 'All fields are required.' }),
        { status: 400, headers }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(
        JSON.stringify({ error: 'Please enter a valid email address.' }),
        { status: 400, headers }
      );
    }

    if (name.length > 200 || email.length > 320 || subject.length > 500 || message.length > 5000) {
      return new Response(
        JSON.stringify({ error: 'One or more fields exceed the maximum length.' }),
        { status: 400, headers }
      );
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${context.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Scream Jar Support <support@aderasr.com>',
        to: ['admin@remori.io'],
        subject: `[Scream Jar] ${subject}`,
        reply_to: email,
        text: `Name: ${name}\nEmail: ${email}\nSubject: ${subject}\n\n${message}`,
      }),
    });

    if (!res.ok) {
      console.error('Resend API error:', await res.text());
      return new Response(
        JSON.stringify({ error: 'Failed to send message. Please try again later.' }),
        { status: 500, headers }
      );
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers }
    );
  } catch {
    return new Response(
      JSON.stringify({ error: 'An unexpected error occurred.' }),
      { status: 500, headers }
    );
  }
};

export const onRequestOptions: PagesFunction = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': 'https://screamjar.app',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
};
