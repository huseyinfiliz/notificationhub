<?php

namespace HuseyinFiliz\NotificationHub;

use Flarum\Api\Resource\ForumResource;
use Flarum\Api\Schema;
use Flarum\Extend;
use HuseyinFiliz\NotificationHub\Api\Resource\NotificationTypeResource;
use HuseyinFiliz\NotificationHub\Controller\SendNotificationController;
use HuseyinFiliz\NotificationHub\Notification\CustomNotificationBlueprint;

return [
    (new Extend\Frontend('forum'))
        ->js(__DIR__ . '/js/dist/forum.js')
        ->css(__DIR__ . '/resources/less/forum.less'),

    (new Extend\Frontend('admin'))
        ->js(__DIR__ . '/js/dist/admin.js')
        ->css(__DIR__ . '/resources/less/admin.less'),

    (new Extend\Locales(__DIR__ . '/resources/locale')),

    (new Extend\Notification())
        ->type(CustomNotificationBlueprint::class, ['alert']),

    new Extend\ApiResource(NotificationTypeResource::class),

    (new Extend\Routes('api'))
        ->post('/notifications/send', 'huseyinfiliz.notification.send', SendNotificationController::class),

    (new Extend\ApiResource(ForumResource::class))
        ->fields(fn () => [
            Schema\Boolean::make('huseyinfilizNotificationAll')
                ->get(fn ($model, $context) => $context->getActor()->can('huseyinfiliz-notificationhub.send-all')),

            Schema\Boolean::make('huseyinfilizNotificationUser')
                ->get(fn ($model, $context) => $context->getActor()->can('huseyinfiliz-notificationhub.send-user')),
        ]),
];
