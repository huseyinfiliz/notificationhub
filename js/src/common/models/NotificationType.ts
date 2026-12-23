import Model from 'flarum/common/Model';

export default class NotificationType extends Model {
  name = Model.attribute<string>('name');
  excerpt_key = Model.attribute<string | null>('excerpt_key');
  default_url = Model.attribute<string | null>('default_url');
  default_icon = Model.attribute<string | null, unknown>('default_icon', (value) => (typeof value === 'string' && value ? value : 'fas fa-bell'));
  default_message_key = Model.attribute<string | null>('default_message_key');
  is_active = Model.attribute<boolean>('is_active');
  sort_order = Model.attribute<number>('sort_order');
  description = Model.attribute<string | null>('description');
  permission = Model.attribute<string | null>('permission');
  color = Model.attribute<string | null>('color');
  default_recipients = Model.attribute<string | null>('default_recipients');
  createdAt = Model.attribute<Date, string>('createdAt', Model.transformDate);
  updatedAt = Model.attribute<Date, string>('updatedAt', Model.transformDate);
}
