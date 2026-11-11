// Prints the link that adds the bot to a server with exactly the permissions it uses.
require('dotenv').config({ quiet: true });
const { PermissionsBitField, PermissionFlagsBits: P } = require('discord.js');

const permissions = new PermissionsBitField([
  P.ViewChannel, P.SendMessages, P.SendMessagesInThreads, P.EmbedLinks, P.AttachFiles, P.ReadMessageHistory,
  P.CreatePublicThreads, // discussion threads under raid posts
  P.MentionEveryone,     // lets it ping the @Raider-style roles even if they aren't set "mentionable"
  P.ManageRoles,         // class / role tags from /setup roles
  P.ManageEvents, P.CreateEvents, // raids in the server's Events tab
  P.UseExternalEmojis,
]).bitfield;

const id = process.env.CLIENT_ID || '1570088342551400501';
console.log(`https://discord.com/oauth2/authorize?client_id=${id}&scope=bot+applications.commands&permissions=${permissions}`);
