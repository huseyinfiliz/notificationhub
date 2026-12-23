<?php

namespace HuseyinFiliz\NotificationHub\Jobs;

use Flarum\Notification\NotificationSyncer;
use Flarum\User\User;
use HuseyinFiliz\NotificationHub\Model\NotificationHub;
use HuseyinFiliz\NotificationHub\Notification\CustomNotificationBlueprint;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\Queue;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class SendCustomNotifications implements ShouldQueue
{
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(
        protected array $selectionCriteria,
        protected string $messageText,
        protected ?int $fromUserId,
        protected int $subjectId,
        protected string $url,
        protected string $icon
    ) {
    }

    public function handle(NotificationSyncer $notificationSyncer, Queue $queue): void
    {
        $fromUser = $this->fromUserId ? User::find($this->fromUserId) : null;

        $notificationHub = NotificationHub::find($this->subjectId);
        if (! $notificationHub) {
            return;
        }

        $all = ! empty($this->selectionCriteria['all']);
        $groupIds = $this->selectionCriteria['groupIds'] ?? [];
        $userIds = $this->selectionCriteria['userIds'] ?? [];

        // Fan out broad broadcasts into batched user-ID jobs inside the queue worker
        // so the originating HTTP request returns immediately.
        if ($all || ! empty($groupIds)) {
            $query = User::query()->select('id');

            if (! $all) {
                $query->where(function (Builder $q) use ($groupIds, $userIds) {
                    $q->whereHas('groups', function (Builder $gQuery) use ($groupIds) {
                        $gQuery->whereIn('id', $groupIds);
                    });

                    if (! empty($userIds)) {
                        $q->orWhereIn('id', $userIds);
                    }
                });
            }

            $query->chunkById(1000, function (Collection $users) use ($queue) {
                $queue->push(new self(
                    ['userIds' => $users->pluck('id')->all()],
                    $this->messageText,
                    $this->fromUserId,
                    $this->subjectId,
                    $this->url,
                    $this->icon
                ));
            });

            return;
        }

        if (empty($userIds)) {
            return;
        }

        User::whereIn('id', $userIds)->chunkById(100, function (Collection $users) use ($notificationSyncer, $fromUser, $notificationHub) {
            $blueprint = new CustomNotificationBlueprint(
                $this->messageText,
                $notificationHub,
                $fromUser,
                'custom_admin_notification',
                $this->url,
                $this->icon
            );
            $notificationSyncer->sync($blueprint, $users->all());
        });
    }
}
