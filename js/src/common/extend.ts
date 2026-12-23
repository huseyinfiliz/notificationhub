import Extend from 'flarum/common/extenders';
import NotificationType from './models/NotificationType';

export default [new Extend.Store().add('notification-types', NotificationType)];
