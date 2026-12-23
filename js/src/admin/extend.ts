import app from 'flarum/admin/app';
import Extend from 'flarum/common/extenders';
import commonExtend from '../common/extend';
import SettingsPage from './Pages/SettingsPage';

export default [
  ...commonExtend,

  new Extend.Admin()
    .page(SettingsPage)
    .permission(
      () => ({
        icon: 'fas fa-bell',
        label: app.translator.trans('huseyinfiliz-notificationhub.admin.permissions.send_all'),
        permission: 'huseyinfiliz-notificationhub.send-all',
      }),
      'moderate'
    )
    .permission(
      () => ({
        icon: 'fas fa-bell',
        label: app.translator.trans('huseyinfiliz-notificationhub.admin.permissions.send_user'),
        permission: 'huseyinfiliz-notificationhub.send-user',
      }),
      'moderate'
    ),
];
