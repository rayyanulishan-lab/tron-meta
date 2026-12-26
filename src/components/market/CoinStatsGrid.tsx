interface CoinStatsGridProps {
  stats: Array<{
    label: string;
    value: string;
  }>;
}

const CoinStatsGrid = ({ stats }: CoinStatsGridProps) => {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-2">
      {stats.map((stat) => (
        <div key={stat.label} className="market-detail-stat-card">
          <p className="market-detail-stat-label">{stat.label}</p>
          <p className="market-detail-stat-value">{stat.value}</p>
        </div>
      ))}
    </div>
  );
};

export default CoinStatsGrid;