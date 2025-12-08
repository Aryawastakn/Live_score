require('dotenv').config();
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

async function main() {
    const targetEmail = process.argv[2];
    if (!targetEmail) {
        console.error('Usage: node scripts/test-email.js <your-email>');
        process.exit(1);
    }

    console.log('Sending test email to:', targetEmail);
    console.log('SMTP Host:', process.env.SMTP_HOST);
    console.log('SMTP User:', process.env.SMTP_USER);

    try {
        const info = await transporter.sendMail({
            from: process.env.SMTP_FROM || '"Test" <noreply@example.com>',
            to: targetEmail,
            subject: 'Test Email from Live Score',
            text: 'If you receive this, your SMTP configuration is working!',
        });

        console.log('✅ Email sent successfully!');
        console.log('Message ID:', info.messageId);
    } catch (err) {
        console.error('❌ Failed to send email:', err.message);
        console.error('Full connection config:', {
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT,
            user: process.env.SMTP_USER,
            secure: process.env.SMTP_SECURE
        });
    }
}

main();
