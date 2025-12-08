const nodemailer = require('nodemailer');

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/**
 * Send a notification to a list of users
 * @param {Array} users - Array of user objects (must have .email)
 * @param {Object} fixture - The fixture data
 * @param {Object} event - The specific event (type: "Goal")
 * @param {Object} prediction - Prediction data from API
 */
async function sendGoalNotification(users, fixture, event, prediction) {
  if (!users || users.length === 0) return;

  const emails = users.map(u => u.email).filter(Boolean);
  if (emails.length === 0) return;

  const subject = `GOAL! ${event.team.name} vs ${fixture.teams.home.name === event.team.name ? fixture.teams.away.name : fixture.teams.home.name}`;

  const text = `
    GOAL!
    
    ${event.team.name} has scored!
    
    Match: ${fixture.teams.home.name} vs ${fixture.teams.away.name}
    Time: ${event.time.elapsed}'
    Player: ${event.player.name}
    Score: ${fixture.goals.home} - ${fixture.goals.away}
    
    ${prediction ? `Win Probability: Home ${prediction.predictions.percent.home} - Draw ${prediction.predictions.percent.draw} - Away ${prediction.predictions.percent.away}` : ''}

    Follow live: http://localhost:${process.env.PORT || 3000}/
  `;

  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 5px;">
      <h2 style="color: #e74c3c;">GOAL!</h2>
      <h3>${event.team.name} has scored!</h3>
      <p><strong>Match:</strong> ${fixture.teams.home.name} vs ${fixture.teams.away.name}</p>
      <p><strong>Time:</strong> ${event.time.elapsed}'</p>
      <p><strong>Player:</strong> ${event.player.name}</p>
      <div style="font-size: 24px; font-weight: bold; margin: 15px 0;">
        Score: ${fixture.goals.home} - ${fixture.goals.away}
      </div>
      ${prediction ? `
      <div style="background-color: #f8f9fa; padding: 10px; border-radius: 5px; margin-bottom: 15px;">
        <strong>Win Probability:</strong><br>
        Home: ${prediction.predictions.percent.home}% | Draw: ${prediction.predictions.percent.draw}% | Away: ${prediction.predictions.percent.away}%
      </div>` : ''}
      <p><a href="http://localhost:${process.env.PORT || 3000}/" style="background-color: #3498db; color: white; padding: 10px 20px; text-decoration: none; border-radius: 3px;">Follow Live</a></p>
    </div>
  `;

  try {
    // Send to all users strictly as BCC to protect privacy
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || '"Live Score" <noreply@example.com>',
      bcc: emails,
      subject: subject,
      text: text,
      html: html,
    });
    console.log(`✓ Notifications sent: ${info.messageId}`);
  } catch (error) {
    console.error('✗ Error sending notifications:', error.message);
  }
}

module.exports = { sendGoalNotification };
