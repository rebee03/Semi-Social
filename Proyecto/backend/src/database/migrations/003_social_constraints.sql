WITH duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY LEAST(requester_id, addressee_id),
                        GREATEST(requester_id, addressee_id)
           ORDER BY created_at DESC, id
         ) AS position
  FROM semi_social_g12.friend_requests
  WHERE status = 'pending'
)
UPDATE semi_social_g12.friend_requests AS request
SET status = 'cancelled', updated_at = NOW()
FROM duplicates
WHERE request.id = duplicates.id AND duplicates.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS friend_requests_pending_pair_unique
  ON semi_social_g12.friend_requests (
    LEAST(requester_id, addressee_id),
    GREATEST(requester_id, addressee_id)
  )
  WHERE status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique
  ON semi_social_g12.users (LOWER(username));
