import type Mithril from 'mithril';
import Notification from 'flarum/forum/components/Notification';
import { getContrastTextColor } from '../../common/utils/color';

interface CustomNotificationContent {
  icon?: string;
  url?: string;
  excerpt?: string;
  message?: string;
  color?: string;
}

export default class CustomNotification extends Notification {
  private notificationContent(): CustomNotificationContent {
    return (this.attrs.notification?.content() || {}) as CustomNotificationContent;
  }

  icon() {
    return this.notificationContent().icon || '';
  }

  href() {
    return this.notificationContent().url || '';
  }

  excerpt() {
    return this.notificationContent().excerpt;
  }

  content() {
    return m('div', this.notificationContent().message);
  }

  view(vnode: Mithril.Vnode<any, this>) {
    const view = super.view(vnode);
    const color = this.notificationContent().color;

    if (color && view && view.attrs) {
      const textColor = getContrastTextColor(color);
      const attrs = view.attrs as Record<string, any>;
      return {
        ...view,
        attrs: {
          ...attrs,
          style: {
            ...attrs.style,
            backgroundColor: color,
            ...(textColor ? { '--notificationhub-text-color': textColor } : {}),
          },
        },
      };
    }

    return view;
  }
}
