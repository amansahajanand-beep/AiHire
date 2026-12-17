import { getScoreColor } from '../../utils/helpers';

export default function MatchScoreBadge({ score }) {
  const colors = getScoreColor(score);
  return (
    <span className={`text-ui font-semibold ${colors.text}`}>
      {score}%
    </span>
  );
}
