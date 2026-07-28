window._PERMS = {
  admin:  {canEdit:true, canDelete:true, canManageUsers:true, seeMoney:true, canSync:true},
  editor: {canEdit:true, canDelete:false,canManageUsers:false,seeMoney:true, canSync:false},
  viewer: {canEdit:false,canDelete:false,canManageUsers:false,seeMoney:false,canSync:false},
};
// Role order used by the role <select>, plus its translation keys
const ROLES = ['viewer','editor','admin'];
const ROLE_OPT = {viewer:'vOpt',editor:'eOpt',admin:'aOpt'};

window._role = 'viewer';
window._can  = p => !!(window._PERMS[window._role]?.[p]);
window._m    = (v,u='ج.م') => window._can('seeMoney') ? (isNaN(v)?v:Number(v).toLocaleString('ar-EG'))+(u?' '+u:'') : '0'+(u?' '+u:'');
