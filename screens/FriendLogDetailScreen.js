import React from 'react';
import LogDetail from '../components/LogDetail';
import SafetyMenu from '../components/SafetyMenu';

// A friend's diary entry: the same page as the fan's own, with report and block
// in place of edit and delete. Expenses and goods are never fetched for others.
export default function FriendLogDetailScreen({ theme = 'light', log, author, transition, onBack, onBlocked }) {
  return (
    <LogDetail
      theme={theme}
      log={log}
      author={{ nickname: author?.nickname, avatarUrl: author?.avatar_url }}
      team={author?.my_team}
      transition={transition}
      onBack={onBack}
      menu={author?.id ? <SafetyMenu theme={theme} target={author} logId={log.id} color="#FFFFFF" onBlocked={onBlocked} /> : null}
    />
  );
}
