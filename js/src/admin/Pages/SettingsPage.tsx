import app from 'flarum/admin/app';
import ExtensionPage, { type ExtensionPageAttrs } from 'flarum/admin/components/ExtensionPage';
import Alert from 'flarum/common/components/Alert';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import type { TabItem } from 'flarum/common/components/Tabs';
import type ItemList from 'flarum/common/utils/ItemList';
import type Mithril from 'mithril';
import NotificationType from '../../common/models/NotificationType';
import AddNotificationTypeModal from '../components/AddNotificationTypeModal';

function sortNotificationTypes(types: NotificationType[]): NotificationType[] {
  return [...types].sort((a, b) => {
    const orderDiff = (a.sort_order() ?? 0) - (b.sort_order() ?? 0);
    if (orderDiff !== 0) {
      return orderDiff;
    }

    return Number(a.id() ?? 0) - Number(b.id() ?? 0);
  });
}

export default class SettingsPage extends ExtensionPage {
  private notificationTypes: NotificationType[] | null = null;
  private loading: boolean = false;
  private error: string | null = null;

  oninit(vnode: Mithril.Vnode<ExtensionPageAttrs, this>) {
    super.oninit(vnode);
    this.loadNotificationTypes();
  }

  pageTabItems(): ItemList<TabItem> {
    const items = super.pageTabItems();

    items.add(
      'notification-types',
      {
        id: 'notification-types',
        label: app.translator.trans('huseyinfiliz-notificationhub.admin.title.page_title'),
        icon: 'fas fa-bell',
      },
      100
    );

    return items;
  }

  pageTabContent(tab: string, vnode: Mithril.VnodeDOM<ExtensionPageAttrs, this>): Mithril.Children {
    if (tab === 'notification-types') {
      return <div className="NotificationHubSettingsPage">{this.buildContent()}</div>;
    }

    return super.pageTabContent(tab, vnode);
  }

  private buildContent() {
    if (this.loading) {
      return m('.NotificationTypesPage-loading', LoadingIndicator.component());
    }

    if (this.error) {
      return m('.NotificationTypesPage-error', Alert.component({ type: 'error' }, this.error));
    }

    return m('.NotificationTypesPage-content', [
      m('.header', [
        m('h1', app.translator.trans('huseyinfiliz-notificationhub.admin.title.page_title')),
        m(
          'button.add-button',
          {
            type: 'button',
            onclick: () => this.showAddModal(),
          },
          [m('i.fas.fa-plus'), ' ', app.translator.trans('huseyinfiliz-notificationhub.admin.settings.add_button')]
        ),
      ]),

      m('.separator'),

      m(
        '.notification-list',
        this.notificationTypes && this.notificationTypes.length > 0
          ? this.notificationTypes.map((type) =>
              m('.notification-card', [
                m('.status-indicator', { className: type.is_active() ? 'active' : 'inactive' }),
                m('.notification-icon', [m('i', { className: type.default_icon() || 'fas fa-bell' })]),
                m('.notification-content', [
                  m('.notification-title', [m('span.notification-name', type.name())]),
                  m('.notification-description', type.description()),
                ]),
                m('.notification-actions', [
                  m(
                    'button.action-button',
                    {
                      type: 'button',
                      onclick: () => this.showEditModal(type),
                    },
                    m('i.fas.fa-edit')
                  ),
                  m(
                    'button.action-button.delete',
                    {
                      type: 'button',
                      onclick: () => this.deleteNotificationType(type),
                    },
                    m('i.fas.fa-trash')
                  ),
                ]),
              ])
            )
          : m('.NotificationTypesPage-empty', app.translator.trans('huseyinfiliz-notificationhub.admin.settings.no_data'))
      ),
    ]);
  }

  private showAddModal() {
    app.modal.show(AddNotificationTypeModal, {
      onSave: (type: NotificationType) => {
        this.notificationTypes = sortNotificationTypes([...(this.notificationTypes || []), type]);
        m.redraw();
      },
    });
  }

  private showEditModal(type: NotificationType) {
    app.modal.show(AddNotificationTypeModal, {
      notificationType: type,
      onSave: (updatedType: NotificationType) => {
        const current = this.notificationTypes || [];
        this.notificationTypes = sortNotificationTypes(current.map((item) => (item.id() === updatedType.id() ? updatedType : item)));
        m.redraw();
      },
    });
  }

  async loadNotificationTypes() {
    this.loading = true;
    this.error = null;
    m.redraw();

    try {
      await app.store.find('notification-types');
      this.notificationTypes = sortNotificationTypes(app.store.all<NotificationType>('notification-types'));
    } catch (e: any) {
      this.error = e.message || 'Failed to load notification types';
    } finally {
      this.loading = false;
      m.redraw();
    }
  }

  async deleteNotificationType(type: NotificationType) {
    const confirmed = await app.confirm({
      message: app.translator.trans('huseyinfiliz-notificationhub.admin.settings.delete_confirm'),
      confirmText: app.translator.trans('huseyinfiliz-notificationhub.admin.settings.delete_button'),
      danger: true,
    });

    if (!confirmed) {
      return;
    }

    try {
      await type.delete();
      this.notificationTypes = sortNotificationTypes((this.notificationTypes || []).filter((item) => item.id() !== type.id()));
      m.redraw();
    } catch (e: any) {
      this.error = e.message || 'Failed to delete notification type';
      m.redraw();
    }
  }
}
