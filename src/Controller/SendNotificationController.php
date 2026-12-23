<?php

namespace HuseyinFiliz\NotificationHub\Controller;

use Flarum\Foundation\ValidationException;
use Flarum\Group\Group;
use Flarum\Http\RequestUtil;
use Flarum\User\Exception\PermissionDeniedException;
use Flarum\User\UserRepository;
use HuseyinFiliz\NotificationHub\Jobs\SendCustomNotifications;
use HuseyinFiliz\NotificationHub\Model\NotificationHub;
use HuseyinFiliz\NotificationHub\Utils\UrlValidator;
use Illuminate\Contracts\Queue\Queue;
use Illuminate\Contracts\Translation\Translator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Arr;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;

class SendNotificationController implements RequestHandlerInterface
{
    public function __construct(
        protected UserRepository $users,
        protected Queue $queue,
        protected Translator $translator
    ) {
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $actor = RequestUtil::getActor($request);

        $data = (array) $request->getParsedBody();
        $rawGroupIds = Arr::get($data, 'groupIds', []);
        $rawUserIds = Arr::get($data, 'userIds', []);
        $groupIds = is_array($rawGroupIds)
            ? array_values(array_unique(array_filter(array_map('intval', $rawGroupIds), fn (int $id) => $id > 0)))
            : [];
        $userIds = is_array($rawUserIds)
            ? array_values(array_unique(array_filter(array_map('intval', $rawUserIds), fn (int $id) => $id > 0)))
            : [];

        $hasMemberGroup = in_array(Group::MEMBER_ID, $groupIds, true);

        if (! empty($groupIds)) {
            $actor->assertCan('huseyinfiliz-notificationhub.send-all');
        } elseif (! $actor->can('huseyinfiliz-notificationhub.send-all')) {
            $actor->assertCan('huseyinfiliz-notificationhub.send-user');
        }

        $messageText = trim((string) Arr::get($data, 'message'));
        $fromUserId = Arr::get($data, 'fromUserId');
        $subjectId = Arr::get($data, 'subjectId');
        $url = (string) Arr::get($data, 'url', '#');
        $icon = (string) Arr::get($data, 'icon', 'fas fa-bell');

        if (! $messageText) {
            throw new ValidationException(['message' => [$this->translator->trans('huseyinfiliz-notificationhub.api.message_required')]]);
        }

        if (mb_strlen($messageText, 'UTF-8') > 5000) {
            throw new ValidationException(['message' => [$this->translator->trans('huseyinfiliz-notificationhub.api.message_too_long')]]);
        }

        if (empty($userIds) && empty($groupIds)) {
            throw new ValidationException(['userIds' => [$this->translator->trans('huseyinfiliz-notificationhub.api.user_ids_required')]]);
        }

        if (! $subjectId) {
            throw new ValidationException(['subjectId' => [$this->translator->trans('huseyinfiliz-notificationhub.api.subject_id_required')]]);
        }

        if (! $actor->can('huseyinfiliz-notificationhub.send-all') && count($userIds) > 1) {
            throw new ValidationException(['userIds' => [$this->translator->trans('huseyinfiliz-notificationhub.api.multiple_recipients_not_allowed')]]);
        }

        if (mb_strlen($icon, 'UTF-8') > 100) {
            throw new ValidationException(['icon' => [$this->translator->trans('huseyinfiliz-notificationhub.api.field_too_long')]]);
        }

        $url = UrlValidator::validate($url, $this->translator, 'url') ?? '#';

        if (! $actor->isAdmin() || ! $fromUserId) {
            $fromUserId = $actor->id;
        }
        $fromUserId = $fromUserId ? (int) $fromUserId : null;

        $notificationHub = NotificationHub::find($subjectId);
        if (! $notificationHub) {
            throw new ValidationException(['subjectId' => [$this->translator->trans('huseyinfiliz-notificationhub.api.subject_id_required')]]);
        }

        if ($notificationHub->permission && ! $actor->isAdmin()) {
            $allowedGroups = array_filter(array_map('trim', explode(',', $notificationHub->permission)));
            $actorGroups = array_map('strval', $actor->groups->pluck('id')->toArray());

            if (empty(array_intersect($allowedGroups, $actorGroups))) {
                throw new PermissionDeniedException();
            }
        }

        if ($hasMemberGroup) {
            $recipientsCount = $this->users->query()->count();
        } else {
            $filterClosure = function (Builder $query) use ($groupIds, $userIds) {
                $hasCondition = false;
                if (! empty($groupIds)) {
                    $query->whereHas('groups', function (Builder $gQuery) use ($groupIds) {
                        $gQuery->whereIn('id', $groupIds);
                    });
                    $hasCondition = true;
                }
                if (! empty($userIds)) {
                    if ($hasCondition) {
                        $query->orWhereIn('id', $userIds);
                    } else {
                        $query->whereIn('id', $userIds);
                    }
                }
            };

            $recipientsCount = $this->users->query()->where($filterClosure)->count();
        }

        if ($recipientsCount > 0) {
            $criteria = $hasMemberGroup
                ? ['all' => true]
                : (! empty($groupIds)
                    ? ['groupIds' => $groupIds, 'userIds' => $userIds]
                    : ['userIds' => $userIds]);

            $this->queue->push(new SendCustomNotifications(
                $criteria,
                $messageText,
                $fromUserId,
                (int) $subjectId,
                $url,
                $icon
            ));
        }

        return new JsonResponse([
            'recipientsCount' => $recipientsCount,
        ]);
    }
}
