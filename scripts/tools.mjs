// The Lantern Shopping tool server this plugin connects to, and the tools its skill and commands may name.
// scripts/validate.mjs checks the plugin against these. scripts/check-live.mjs checks these against the live server.
export const MCP_URL = 'https://mcp.lanternshopping.com/mcp';
export const MCP_SERVER_KEY = 'lantern-promos';
export const TOOLS = [
  'find_store_coupons',
  'find_deals',
  'get_apply_link',
  'show_deals',
  'find_local_deals',
  'create_deal_alert',
  'list_deal_alerts',
  'stop_deal_alert',
  'get_shopping_profile',
  'save_shopping_rule',
  'remove_shopping_rule',
  'save_shopping_detail',
  'remove_shopping_detail',
  'save_purchase',
  'list_purchases',
  'remove_purchase',
  'delete_my_account',
];
// Tools the server keeps for its own Lantern Shopping card, which an assistant must not call. The skill and commands
// never name them, and scripts/check-live.mjs does not report them as tools the plugin leaves out.
export const CARD_TOOLS = ['send_offer_feedback'];
