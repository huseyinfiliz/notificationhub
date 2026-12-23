<?php

namespace HuseyinFiliz\NotificationHub\Api\Resource;

use Closure;
use Flarum\Api\Context;
use Flarum\Api\Endpoint;
use Flarum\Api\Resource\AbstractDatabaseResource;
use Flarum\Api\Schema;
use Flarum\Api\Sort\SortColumn;
use Flarum\Locale\TranslatorInterface;
use HuseyinFiliz\NotificationHub\Model\NotificationHub;
use HuseyinFiliz\NotificationHub\Utils\UrlValidator;

/**
 * @extends AbstractDatabaseResource<NotificationHub>
 */
class NotificationTypeResource extends AbstractDatabaseResource
{
    public function __construct(
        protected TranslatorInterface $translator
    ) {
    }

    public function type(): string
    {
        return 'notification-types';
    }

    public function model(): string
    {
        return NotificationHub::class;
    }

    public function endpoints(): array
    {
        return [
            Endpoint\Index::make()
                ->authenticated()
                ->visible(fn (Context $context) => $context->getActor()->can('huseyinfiliz-notificationhub.send-all')
                    || $context->getActor()->can('huseyinfiliz-notificationhub.send-user'))
                ->defaultSort('sort_order')
                ->paginate(100, 200),
            Endpoint\Create::make()
                ->authenticated()
                ->can('huseyinfiliz-notificationhub.send-all'),
            Endpoint\Update::make()
                ->authenticated()
                ->can('huseyinfiliz-notificationhub.send-all'),
            Endpoint\Delete::make()
                ->authenticated()
                ->can('huseyinfiliz-notificationhub.send-all'),
        ];
    }

    public function sorts(): array
    {
        return [
            SortColumn::make('sort_order'),
            SortColumn::make('name'),
            SortColumn::make('createdAt'),
        ];
    }

    public function fields(): array
    {
        $emptyToNull = fn (mixed $value): mixed => is_string($value) ? (trim($value) === '' ? null : trim($value)) : $value;
        $canSendOrManage = fn (NotificationHub $model, Context $context): bool => $context->getActor()->can('huseyinfiliz-notificationhub.send-all')
            || $context->getActor()->can('huseyinfiliz-notificationhub.send-user');

        return [
            Schema\Str::make('name')
                ->writable()
                ->requiredOnCreate()
                ->rule('filled', fn (Context $context) => $context->updating())
                ->maxLength(255)
                ->deserialize(fn (mixed $value): mixed => is_string($value) ? trim($value) : $value)
                ->validationMessages([
                    'name.required' => $this->translator->trans('huseyinfiliz-notificationhub.api.name_required'),
                    'name.filled' => $this->translator->trans('huseyinfiliz-notificationhub.api.name_required'),
                    'name.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.name_too_long'),
                ]),
            Schema\Str::make('excerpt_key')
                ->nullable()
                ->writable()
                ->maxLength(255)
                ->deserialize($emptyToNull)
                ->validationMessages([
                    'excerpt_key.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long'),
                ]),
            Schema\Str::make('default_url')
                ->nullable()
                ->writable()
                ->maxLength(2048)
                ->deserialize($emptyToNull)
                ->rule(fn () => function (string $attribute, mixed $value, Closure $fail): void {
                    if (! is_string($value) || $value === '' || $value === '#') {
                        return;
                    }
                    if (! UrlValidator::isValidScheme($value)) {
                        $fail($this->translator->trans('huseyinfiliz-notificationhub.api.invalid_url_scheme'));
                    }
                })
                ->validationMessages([
                    'default_url.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.url_too_long'),
                ]),
            Schema\Str::make('default_icon')
                ->nullable()
                ->writable()
                ->maxLength(255)
                ->deserialize($emptyToNull)
                ->validationMessages([
                    'default_icon.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long'),
                ]),
            Schema\Str::make('default_message_key')
                ->nullable()
                ->writable()
                ->maxLength(500)
                ->deserialize($emptyToNull)
                ->validationMessages([
                    'default_message_key.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long'),
                ]),
            Schema\Boolean::make('is_active')
                ->writable()
                ->default(fn () => true),
            Schema\Integer::make('sort_order')
                ->writable()
                ->default(fn () => 0)
                ->min(0)
                ->validationMessages([
                    'sort_order.integer' => $this->translator->trans('huseyinfiliz-notificationhub.api.sort_order_invalid'),
                    'sort_order.numeric' => $this->translator->trans('huseyinfiliz-notificationhub.api.sort_order_invalid'),
                    'sort_order.min' => $this->translator->trans('huseyinfiliz-notificationhub.api.sort_order_invalid'),
                ]),
            Schema\Str::make('description')
                ->nullable()
                ->writable()
                ->maxLength(1000)
                ->deserialize($emptyToNull)
                ->validationMessages([
                    'description.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long'),
                ]),
            Schema\Str::make('permission')
                ->nullable()
                ->writable()
                ->visible($canSendOrManage)
                ->maxLength(255)
                ->deserialize($emptyToNull)
                ->validationMessages([
                    'permission.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long'),
                ]),
            Schema\Str::make('color')
                ->nullable()
                ->writable()
                ->maxLength(32)
                ->regex('/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/')
                ->deserialize($emptyToNull)
                ->validationMessages([
                    'color.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long'),
                    'color.regex' => $this->translator->trans('huseyinfiliz-notificationhub.api.invalid_color'),
                ]),
            Schema\Str::make('default_recipients')
                ->nullable()
                ->writable()
                ->visible($canSendOrManage)
                ->maxLength(5000)
                ->deserialize($emptyToNull)
                ->validationMessages([
                    'default_recipients.max' => $this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long'),
                ]),
            Schema\DateTime::make('createdAt')
                ->get(fn (NotificationHub $model) => $model->created_at),
            Schema\DateTime::make('updatedAt')
                ->get(fn (NotificationHub $model) => $model->updated_at),
        ];
    }
}
