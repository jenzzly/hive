/**
 * Deprecated alias: there is one system-admin area now (canonical
 * role systemAdmin). /admin renders the same shell as /system-admin
 * so existing bookmarks keep working. File/route rename is a later
 * cleanup commit; do not add admin-only views here.
 */
export { SuperAdminShell as AdminShell } from './SuperAdminShell';
