// The Lantern Promos tool server this plugin connects to, and the tools its skill and commands may name.
// scripts/validate.mjs checks the plugin against these. scripts/check-live.mjs checks these against the live server.
export const MCP_URL = 'https://mcp.lanternpromos.com/mcp';
export const MCP_SERVER_KEY = 'lantern-promos';
export const TOOLS = [
  'find_store_coupons',
  'find_deals',
  'get_apply_link',
  'show_deals',
  'find_black_friday_store_discounts',
  'find_black_friday_deals',
  'find_facebook_marketplace_deals',
  'create_deal_alert',
  'list_deal_alerts',
  'stop_deal_alert',
  'delete_my_account',
];
// Tools the server keeps for its own Lantern Promos card, which an assistant must not call. The skill and commands
// never name them, and scripts/check-live.mjs does not report them as tools the plugin leaves out.
export const CARD_TOOLS = ['send_offer_feedback'];
