import { useEffect } from "react";
import LeaderboardPanel from "@/components/LeaderboardPanel";

const Leaderboard = () => {
  useEffect(() => {
    document.title = "Leaderboard | TRON Meta";
  }, []);

  return (
    <main className="container mx-auto px-2 sm:px-4 py-4 sm:py-8 max-w-full">
      <h1 className="sr-only">Leaderboard</h1>
      <LeaderboardPanel />
    </main>
  );
};

export default Leaderboard;
