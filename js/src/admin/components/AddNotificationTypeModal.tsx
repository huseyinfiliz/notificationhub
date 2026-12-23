import app from 'flarum/admin/app';
import Button from 'flarum/common/components/Button';
import FormModal, { IFormModalAttrs } from 'flarum/common/components/FormModal';
import IconInput from 'flarum/common/components/IconInput';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import Switch from 'flarum/common/components/Switch';
import Group from 'flarum/common/models/Group';
import type Mithril from 'mithril';
import RecipientPicker from '../../common/components/RecipientPicker';
import NotificationType from '../../common/models/NotificationType';
import { getContrastTextColor } from '../../common/utils/color';
import { parseRecipients, resolveRecipients, serializeRecipients, Recipient } from '../../common/utils/recipients';

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

interface NotificationTypeModalAttrs extends IFormModalAttrs {
  notificationType?: NotificationType;
  onSave: (notificationType: NotificationType) => void;
}

interface NotificationTypeFormData {
  name: string;
  excerpt_key: string | null;
  default_icon: string | null;
  default_message_key: string | null;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  permission: string | null;
  color: string | null;
  default_url: string | null;
  default_recipients: string | null;
}

export default class AddNotificationTypeModal extends FormModal<NotificationTypeModalAttrs> {
  private formData!: NotificationTypeFormData;
  private recipients: Recipient[] = [];
  private permissionGroups: Group[] = [];
  private loadingRecipients: boolean = false;
  private colorTouched: boolean = false;

  /** Discards stale async recipient/permission-group lookups (mirrors NotificationUserModal). */
  private recipientsLoadToken = 0;

  oninit(vnode: Mithril.Vnode<NotificationTypeModalAttrs, this>) {
    super.oninit(vnode);
    this.recipients = [];
    this.permissionGroups = [];

    if (this.attrs.notificationType) {
      this.formData = {
        name: this.attrs.notificationType.name() || '',
        description: this.attrs.notificationType.description() ?? null,
        default_icon: this.attrs.notificationType.attribute<string | null>('default_icon') ?? null,
        default_message_key: this.attrs.notificationType.default_message_key() ?? null,
        default_url: this.attrs.notificationType.default_url() ?? null,
        excerpt_key: this.attrs.notificationType.excerpt_key() ?? null,
        is_active: Boolean(this.attrs.notificationType.is_active()),
        sort_order: this.attrs.notificationType.sort_order() ?? 0,
        permission: this.attrs.notificationType.permission() ?? null,
        color: this.attrs.notificationType.color() ?? null,
        default_recipients: this.attrs.notificationType.default_recipients() ?? null,
      };

      this.loadDefaultRecipients(this.formData.default_recipients);
      this.loadPermissionGroups(this.formData.permission);
    } else {
      this.formData = {
        name: '',
        excerpt_key: '',
        default_icon: 'fas fa-bell',
        default_message_key: null,
        description: null,
        is_active: true,
        sort_order: 1,
        permission: null,
        color: null,
        default_url: null,
        default_recipients: null,
      };
    }
  }

  /** permission is stored as a plain comma-separated list of group ids (no "group:" prefix, unlike default_recipients). */
  private loadPermissionGroups(raw: string | null) {
    this.permissionGroups = [];
    if (!raw) {
      return;
    }

    raw
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
      .forEach((id) => {
        const group = app.store.getById<Group>('groups', id);
        if (group) {
          this.permissionGroups.push(group);
        }
      });
  }

  private loadDefaultRecipients(raw: string | null) {
    const refs = parseRecipients(raw);

    this.recipientsLoadToken += 1;
    const token = this.recipientsLoadToken;
    const isStale = () => token !== this.recipientsLoadToken;

    if (refs.length === 0) {
      this.recipients = [];
      this.loadingRecipients = false;
      return;
    }

    this.recipients = [];
    this.loadingRecipients = true;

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

  /** Empty is allowed (no color set); anything non-empty must be a valid hex code. */
  private get isColorValid(): boolean {
    const color = (this.formData.color || '').trim();
    return color === '' || HEX_COLOR_RE.test(color);
  }

  className() {
    return 'NotificationTypeModal Modal--large';
  }

  title() {
    return app.translator.trans(
      'huseyinfiliz-notificationhub.admin.settings.' + (this.attrs.notificationType ? 'edit_notification_type' : 'add_notification_type')
    );
  }

  content() {
    const t = (key: string) => app.translator.trans('huseyinfiliz-notificationhub.admin.settings.' + key, {}, true);

    return m('.Modal-body', [
      m('.Form', [
        this.buildFormGroup('name', 'text', t('fields.name')),
        this.buildFormGroup('description', 'text', t('fields.description')),
        this.iconField(t),
        this.buildFormGroup('default_message_key', 'text', t('fields.default_message_key')),
        this.buildFormGroup('default_url', 'text', t('fields.default_url')),
        this.buildFormGroup('excerpt_key', 'text', t('fields.excerpt_key')),
        this.colorField(t),
        this.buildFormGroup('sort_order', 'number', t('fields.sort_order')),

        m('.Form-group', [
          m('label', t('fields.default_recipients')),
          this.loadingRecipients
            ? LoadingIndicator.component({ size: 'small' })
            : m(RecipientPicker, {
                recipients: this.recipients,
                onChange: (recipients: Recipient[]) => {
                  this.recipients = recipients;
                },
                searchGroups: true,
                searchUsers: true,
                disabled: this.loading,
                translationPrefix: 'huseyinfiliz-notificationhub.admin',
              }),
        ]),

        m('.Form-group', [
          m('label', t('fields.permission')),
          m('.helpText.permission-help', t('fields.permission_help')),
          m(RecipientPicker, {
            recipients: this.permissionGroups,
            onChange: (groups: Recipient[]) => {
              this.permissionGroups = groups.filter((g) => g.id() !== Group.MEMBER_ID) as Group[];
            },
            searchGroups: true,
            searchUsers: false,
            disabled: this.loading,
            placeholder: t('fields.permission_placeholder'),
            translationPrefix: 'huseyinfiliz-notificationhub.admin',
          }),
        ]),

        m('.Form-group', [
          Switch.component(
            {
              state: this.formData.is_active,
              onchange: (checked: boolean) => {
                this.formData.is_active = checked;
              },
              disabled: this.loading,
            },
            t('fields.active')
          ),
        ]),

        this.previewField(t),

        m('.Form-group', [
          Button.component(
            {
              type: 'submit',
              className: 'Button Button--primary',
              loading: this.loading,
              disabled: !this.formData.name || this.loadingRecipients || !this.isColorValid,
            },
            t('save')
          ),
        ]),
      ]),
    ]);
  }

  private iconField(t: (key: string) => string) {
    return m('.Form-group', [
      m('label', t('fields.icon')),
      m(IconInput, {
        value: this.formData.default_icon || '',
        placeholder: 'fas fa-bell',
        disabled: this.loading,
        oninput: (e: { target: { value: string } }) => {
          this.formData.default_icon = e.target.value;
        },
      }),
    ]);
  }

  private colorField(t: (key: string) => string) {
    const invalid = this.colorTouched && !this.isColorValid;

    return m('.Form-group', [
      m('label', t('fields.color')),
      m('input.FormControl', {
        type: 'text',
        name: 'color',
        className: invalid ? 'color-field-invalid' : '',
        value: this.formData.color || '',
        placeholder: '#ff0000',
        oninput: (e: InputEvent) => {
          this.formData.color = (e.target as HTMLInputElement).value;
          this.colorTouched = true;
        },
        onblur: () => {
          this.colorTouched = true;
        },
        disabled: this.loading,
      }),
      invalid ? m('.helpText.color-field-error', t('fields.color_invalid')) : null,
    ]);
  }

  private previewField(t: (key: string) => string) {
    const color = this.isColorValid ? this.formData.color || null : null;
    const textColor = getContrastTextColor(color);

    return m('.Form-group', [
      m('label', t('fields.preview')),
      m(
        '.NotificationTypePreview',
        m(
          'ul.NotificationGroup-content',
          m(
            'li',
            m(
              'a.Notification.Notification--customNotification',
              {
                style: color ? { backgroundColor: color, ...(textColor ? { '--notificationhub-text-color': textColor } : {}) } : {},
              },
              [
                m('i.icon.HeaderListItem-icon', {
                  className: this.formData.default_icon
                    ? `icon ${this.formData.default_icon} HeaderListItem-icon`
                    : 'icon fas fa-bell HeaderListItem-icon',
                }),
                m('span.HeaderListItem-title', [
                  m('span.HeaderListItem-content', this.formData.name || t('fields.preview_placeholder')),
                  m('span.HeaderListItem-title-spring'),
                ]),
                m('div.HeaderListItem-excerpt', this.formData.excerpt_key || ''),
              ]
            )
          )
        )
      ),
    ]);
  }

  private buildFormGroup(
    field: 'name' | 'excerpt_key' | 'default_message_key' | 'description' | 'default_url' | 'sort_order',
    type: string,
    label: string
  ) {
    const rawValue = this.formData[field];
    const value = type === 'number' ? (Number.isFinite(rawValue) ? String(rawValue) : '') : (rawValue ?? '');

    return m('.Form-group', [
      m('label', label),
      m('input.FormControl', {
        type: type,
        name: field,
        ...(type === 'number' ? { min: 0 } : {}),
        value: value,
        oninput: (e: InputEvent) => {
          const inputValue = (e.target as HTMLInputElement).value;
          if (field === 'sort_order') {
            const parsed = parseInt(inputValue, 10);
            this.formData.sort_order = inputValue === '' || Number.isNaN(parsed) ? 0 : parsed;
          } else {
            this.formData[field] = inputValue;
          }
        },
        disabled: this.loading,
      }),
    ]);
  }

  onsubmit(e: SubmitEvent) {
    e.preventDefault();

    this.colorTouched = true;
    if (!this.isColorValid) {
      m.redraw();
      return;
    }

    this.loading = true;

    const model = this.attrs.notificationType || app.store.createRecord<NotificationType>('notification-types');
    const sortOrder = Number.isFinite(this.formData.sort_order) ? this.formData.sort_order : 0;

    const payload = {
      name: this.formData.name,
      description: this.formData.description || null,
      default_icon: this.formData.default_icon || null,
      default_message_key: this.formData.default_message_key || null,
      default_url: this.formData.default_url || null,
      excerpt_key: this.formData.excerpt_key || null,
      is_active: Boolean(this.formData.is_active),
      sort_order: sortOrder,
      permission: this.permissionGroups.map((g) => g.id()).join(',') || null,
      color: (this.formData.color || '').trim() || null,
      default_recipients: serializeRecipients(this.recipients),
    };

    model
      .save(payload, { errorHandler: this.onerror.bind(this) })
      .then((savedModel) => {
        this.attrs.onSave(savedModel);
        this.hide();
      })
      .catch(() => {
        this.loading = false;
        m.redraw();
      });
  }
}
