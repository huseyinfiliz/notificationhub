import type Mithril from 'mithril';
import app from 'flarum/forum/app';
import Avatar from 'flarum/common/components/Avatar';
import Button from 'flarum/common/components/Button';
import FormModal, { IFormModalAttrs } from 'flarum/common/components/FormModal';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Select from 'flarum/common/components/Select';
import Group from 'flarum/common/models/Group';
import User from 'flarum/common/models/User';
import RecipientPicker from '../../common/components/RecipientPicker';
import NotificationType from '../../common/models/NotificationType';
import { getContrastTextColor } from '../../common/utils/color';
import { parseRecipients, resolveRecipients, Recipient } from '../../common/utils/recipients';

interface NotificationUserModalAttrs extends IFormModalAttrs {
  user?: User;
  forAll?: boolean;
}

export default class NotificationUserModal extends FormModal<NotificationUserModalAttrs> {
  recipients: Recipient[] = [];
  messageText: string = '';
  notificationUrl: string = '';
  notificationIcon: string = '';
  notificationTypes: NotificationType[] | null = null;
  selectedNotificationType: string = '';
  loadingTypes = false;
  loadingRecipients = false;

  /** Incremented every time updateFields() runs; used to discard stale async recipient lookups. */
  private recipientsLoadToken = 0;

  oninit(vnode: Mithril.Vnode<NotificationUserModalAttrs, this>) {
    super.oninit(vnode);
    this.recipients = [];

    if (this.attrs.user) {
      this.recipients.push(this.attrs.user);
    }

    if (this.attrs.forAll) {
      const membersGroup = app.store.getById<Group>('groups', Group.MEMBER_ID);
      if (membersGroup) {
        this.recipients.push(membersGroup);
      }
    }

    this.loadNotificationTypes();
  }

  async loadNotificationTypes() {
    this.loadingTypes = true;
    m.redraw();

    try {
      await app.store.find('notification-types');
      const allTypes = app.store.all<NotificationType>('notification-types');
      const activeTypes = allTypes.filter((item: NotificationType) => item.is_active());

      const userGroups = app.session.user ? (app.session.user.groups() || []).map((g) => g.id()) : [];
      const isAdmin = app.session.user && app.session.user.isAdmin();

      const allowedTypes = activeTypes.filter((item: NotificationType) => {
        if (isAdmin) return true;
        const perm = item.permission();
        if (!perm) return true;

        const allowedGroupIds = perm.split(',').map((id) => id.trim());
        return allowedGroupIds.some((id: string) => userGroups.includes(id));
      });

      this.notificationTypes = allowedTypes.sort(
        (a: NotificationType, b: NotificationType) => (a.sort_order() ?? 0) - (b.sort_order() ?? 0)
      );

      if (this.notificationTypes.length > 0) {
        this.selectedNotificationType = this.notificationTypes[0].id()!;
        this.updateFields(this.notificationTypes[0]);
      }
    } catch (error) {
      console.error('Failed to load notification types:', error);
    } finally {
      this.loadingTypes = false;
      m.redraw();
    }
  }

  updateFields(type: NotificationType) {
    this.notificationUrl = type.default_url() || '';
    this.notificationIcon = type.default_icon() || '';
    this.messageText = type.default_message_key() || '';

    // Bump the token so any in-flight lookups from a previous type selection
    // discard their results instead of mutating the (now stale) recipients list.
    this.recipientsLoadToken += 1;
    const token = this.recipientsLoadToken;
    const isStale = () => token !== this.recipientsLoadToken;

    const defaultRecipients = type.default_recipients();
    const refs = parseRecipients(defaultRecipients);

    if (refs.length === 0) {
      this.recipients = [];
      if (this.attrs.user) {
        this.recipients.push(this.attrs.user);
      }
      if (this.attrs.forAll) {
        const membersGroup = app.store.getById<Group>('groups', Group.MEMBER_ID);
        if (membersGroup) {
          this.recipients.push(membersGroup);
        }
      }
      this.loadingRecipients = false;
      m.redraw();
      return;
    }

    this.recipients = [];
    this.loadingRecipients = true;
    m.redraw();

    resolveRecipients(
      refs,
      (recipient) => {
        this.recipients.push(recipient);
      },
      () => {
        this.loadingRecipients = false;
        m.redraw();
      },
      isStale
    );
  }

  className() {
    return 'huseyinfilizNotificationModal Modal--large';
  }

  title() {
    return app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.title_text');
  }

  onready() {
    this.$('form').find('.js-focus-on-load').first().trigger('focus').trigger('select');
  }

  content() {
    return m(
      '.Modal-body',
      m('.Form', [
        this.recipientsField(),
        this.typeSelectorField(),
        this.messageField(),
        this.urlField(),
        this.previewField(),
        this.submitButtonField(),
      ])
    );
  }

  private recipientsField() {
    return m('.Form-group', [
      m('label', app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.recipients_label')),
      this.loadingRecipients
        ? LoadingIndicator.component({ size: 'small' })
        : m(RecipientPicker, {
            recipients: this.recipients,
            onChange: (recipients: Recipient[]) => {
              this.recipients = recipients;
            },
            searchGroups: app.forum.huseyinfilizNotificationAll(),
            searchUsers: true,
            disabled: this.loading,
            translationPrefix: 'huseyinfiliz-notificationhub.forum',
          }),
    ]);
  }

  private typeSelectorField() {
    const notificationTypeOptions: { [key: string]: string } = {};
    let selectBody: Mithril.Children = 'Custom';

    if (this.notificationTypes && this.notificationTypes.length > 0) {
      this.notificationTypes.forEach((type) => {
        notificationTypeOptions[type.id()!] = type.name();
      });

      selectBody = m(Select, {
        options: notificationTypeOptions,
        value: this.selectedNotificationType,
        onchange: (value: string) => {
          this.selectedNotificationType = value;
          const selectedType = this.notificationTypes!.find((type) => type.id() === value);
          if (selectedType) {
            this.updateFields(selectedType);
          }
        },
        disabled: this.loading,
      });
    } else {
      selectBody = m('p', app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.no_notification_types'));
    }

    return m('.Form-group', [
      m('label', app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.notification_type_label')),
      this.loadingTypes ? m(LoadingIndicator, { size: 'small' }) : selectBody,
    ]);
  }

  private messageField() {
    return m('.Form-group', [
      m('label', app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.message_label')),
      m('textarea.FormControl', {
        name: 'message',
        rows: 5,
        value: this.messageText,
        oninput: (event: InputEvent) => {
          this.messageText = (event.target as HTMLTextAreaElement).value;
        },
        placeholder: app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.preview_message_placeholder', {}, true),
        disabled: this.loading,
      }),
    ]);
  }

  private urlField() {
    return m('.Form-group', [
      m('label', app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.url_label')),
      m('input[type=text].FormControl', {
        name: 'url',
        value: this.notificationUrl,
        oninput: (event: InputEvent) => {
          this.notificationUrl = (event.target as HTMLInputElement).value;
        },
        placeholder: app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.url_placeholder', {}, true),
        disabled: this.loading,
      }),
    ]);
  }

  private previewField() {
    const selectedType = this.notificationTypes?.find((type) => type.id() === this.selectedNotificationType);
    const previewColor = selectedType?.color() || null;
    const textColor = getContrastTextColor(previewColor);

    return m('.Form-group', [
      m('label', app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.preview_title')),
      m(
        '.HeaderList.NotificationList.NotificationPreview-content',
        m(
          '.HeaderList-content',
          m(
            '.HeaderListGroup',
            m(
              'ul.HeaderListGroup-content',
              m(
                'li',
                m(
                  'a.HeaderListItem.Notification.Notification--customNotification',
                  {
                    style: previewColor ? { backgroundColor: previewColor, ...(textColor ? { '--notificationhub-text-color': textColor } : {}) } : {},
                  },
                  [
                    Avatar.component({ user: app.session.user || null }),
                    m('i.icon.HeaderListItem-icon', {
                      className: this.notificationIcon ? `icon ${this.notificationIcon} HeaderListItem-icon` : 'icon fas fa-bell HeaderListItem-icon',
                    }),
                    m(
                      'span.HeaderListItem-title',
                      m(
                        'span.HeaderListItem-content',
                        m(
                          'div.NotificationPreview-messageText',
                          this.messageText ||
                            m('em', app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.preview_message_placeholder'))
                        )
                      ),
                      m('span.HeaderListItem-title-spring')
                    ),
                    m('div.HeaderListItem-actions'),
                    m('div.HeaderListItem-excerpt', this.selectedNotificationType ? String(selectedType?.excerpt_key() || '') : ''),
                  ]
                )
              )
            )
          )
        )
      ),
    ]);
  }

  private submitButtonField() {
    return m('.Form-group', [
      Button.component(
        {
          type: 'submit',
          className: 'Button Button--primary SendNotificationModal-send',
          loading: this.loading,
          disabled: this.recipients.length === 0 || this.messageText === '' || !this.selectedNotificationType || this.loadingRecipients,
        },
        app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.submit_button')
      ),
    ]);
  }

  onsubmit(event: SubmitEvent) {
    event.preventDefault();
    this.loading = true;
    m.redraw();

    const selectedUsers = this.recipients
      .filter((r) => r.data.type === 'users')
      .map((r) => r.id())
      .filter((id): id is string => Boolean(id));
    const selectedGroups = this.recipients
      .filter((r) => r.data.type === 'groups')
      .map((r) => r.id())
      .filter((id): id is string => Boolean(id));
    this.sendNotification(selectedUsers, selectedGroups);
  }

  sendNotification(selectedUsers: string[], selectedGroups: string[]) {
    this.loading = true;
    m.redraw();

    const requestBody = {
      message: this.messageText,
      fromUserId: app.session.user?.id(),
      userIds: selectedUsers,
      groupIds: selectedGroups,
      url: this.notificationUrl,
      icon: this.notificationIcon,
      subjectId: this.selectedNotificationType,
    };

    app
      .request<{ recipientsCount: number }>({
        method: 'POST',
        url: app.forum.attribute('apiUrl') + '/notifications/send',
        body: requestBody,
        errorHandler: this.onerror.bind(this),
      })
      .then(
        (response) => {
          const successMessage = app.translator.trans('huseyinfiliz-notificationhub.forum.modal_notification.notification_sent_message', {
            recipientsCount: response.recipientsCount,
          });
          app.alerts.show({ type: 'success' }, successMessage);
          this.hide();
        },
        () => {
          this.loading = false;
          m.redraw();
        }
      );
  }
}
