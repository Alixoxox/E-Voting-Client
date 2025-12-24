import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Clock, FileText, Loader2, AlertTriangle, Trophy, MapPin, ChevronLeft, ChevronRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import client from "@/api/client";

const VoterDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  // --- STATE ---
  const [activeElectionsList, setActiveElectionsList] = useState([]);
  const [pastResults, setPastResults] = useState([]);
  const [myVoteHistory, setMyVoteHistory] = useState([]);
  
  // Loading States
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Pagination State for History
  const [historyPage, setHistoryPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // 1. Fetch Dashboard Data (Active Elections & Results) - Runs once on load
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoadingDashboard(true);
        const [electionRes, resultsRes] = await Promise.all([
          client.get('/public/active/Elections').catch(e => ({ data: [] })),
          client.get('/public/elections/past-results').catch(e => ({ data: [] }))
        ]);
        setActiveElectionsList(electionRes.data || []);
        setPastResults(resultsRes.data || []);
      } catch (error) {
        console.error("Dashboard Load Error:", error);
      } finally {
        setLoadingDashboard(false);
      }
    };

    if (user) fetchDashboardData();
  }, [user]);

  // 2. Fetch Voting History (Runs on load AND when page changes)
  useEffect(() => {
    const fetchHistory = async () => {
      if (!user) return;
      try {
        setLoadingHistory(true);
        // Fetch specific page
        const res = await client.get(`/users/voting/history?page=${historyPage}&limit=${ITEMS_PER_PAGE}`);
        setMyVoteHistory(res.data || []);
      } catch (error) {
        console.error("History Load Error:", error);
      } finally {
        setLoadingHistory(false);
      }
    };

    fetchHistory();
  }, [user, historyPage]);

  // Helper: Check if user voted in an election (checks against currently loaded history)
  const hasVoted = (electionId) => {
    return myVoteHistory.some(vote => Number(vote.electionid) === Number(electionId));
  };

  return (
    <div className="min-h-screen flex flex-col bg-secondary/10">
      <Navbar />
      
      {/* --- HEADER SECTION --- */}
      <div className="bg-background border-b py-8 shadow-sm">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-bold text-primary">Welcome, {user?.name}</h1>
          <div className="flex gap-3 mt-3 text-muted-foreground flex-wrap items-center">
            <Badge variant="secondary" className="px-3 py-1">CNIC: {user?.cnic}</Badge>
            <Badge variant="secondary" className="px-3 py-1 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Area ID: {user?.areaid}
            </Badge>
            <Badge variant="outline" className="border-green-500 text-green-600 bg-green-50 px-3 py-1 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Verified Voter
            </Badge>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 flex-1">
      <Tabs defaultValue="active" className="w-full space-y-8">
          
          <TabsList className="inline-flex h-11 items-center justify-center rounded-lg bg-muted/50 p-1 text-muted-foreground w-full max-w-md mx-auto sm:mx-0 relative">
            <TabsTrigger 
              value="active"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm flex-1"
            >
              Live Elections
            </TabsTrigger>
            <TabsTrigger 
              value="history"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm flex-1"
            >
              My Votes
            </TabsTrigger>
            <TabsTrigger 
              value="results"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm flex-1"
            >
              Results
            </TabsTrigger>
          </TabsList>
          {/* --- TAB 1: ACTIVE ELECTIONS --- */}
          <TabsContent value="active" className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-in-out outline-none">
            {loadingDashboard ? (
               <div className="flex justify-center py-12"><Loader2 className="animate-spin text-primary h-10 w-10" /></div>
            ) : activeElectionsList.length === 0 ? (
               <div className="text-center py-20 bg-background rounded-xl border border-dashed shadow-sm">
                 <div className="bg-secondary/50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Clock className="h-8 w-8 text-muted-foreground" />
                 </div>
                 <h3 className="text-lg font-semibold">No Active Elections</h3>
                 <p className="text-muted-foreground">There are no elections currently taking place in your region.</p>
               </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {activeElectionsList.map(election => {
                  const alreadyVoted = hasVoted(election.id);
                  return (
                    <Card key={election.id} className={`border-l-4 transition-all duration-300 ${alreadyVoted ? 'border-l-gray-300 opacity-75 bg-gray-50/50' : 'border-l-primary shadow-md hover:shadow-xl hover:-translate-y-1'}`}>
                      <CardHeader>
                        <div className="flex justify-between items-start gap-2">
                          <CardTitle className="text-lg leading-tight line-clamp-2" title={election.name}>
                            {election.name}
                          </CardTitle>
                          <Badge variant={election.seatType === 'National' ? 'default' : 'secondary'} className="shrink-0">
                            {election.seatType}
                          </Badge>
                        </div>
                        <CardDescription className="flex items-center gap-1 pt-2">
                          <Clock className="w-3 h-3" /> Ends: {new Date(election.endDate || election.end_date).toLocaleDateString()}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Button 
                          className="w-full font-semibold" 
                          size="lg"
                          variant={alreadyVoted ? "outline" : "default"}
                          disabled={alreadyVoted}
                          onClick={() => navigate(`/vote/${election.id}`)}
                        >
                          {alreadyVoted ? <><CheckCircle className="w-4 h-4 mr-2 text-green-600"/> Vote Submitted</> : "Vote Now"}
                        </Button>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="history" className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-in-out outline-none">
  <div className="space-y-6 max-w-4xl mx-auto">
    
    {loadingHistory ? (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin h-10 w-10 text-primary" />
      </div>
    ) : (
      <>
        {myVoteHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 bg-background rounded-xl border border-dashed shadow-sm text-center space-y-3">
            <AlertTriangle className="h-16 w-16 text-muted-foreground opacity-20" />
            <h3 className="text-xl font-semibold text-foreground">No Voting History</h3>
            <p className="text-muted-foreground max-w-xs">
              {historyPage === 1 ? "You haven't cast any votes yet." : "No more history found."}
            </p>
            {historyPage > 1 && (
              <Button variant="link" onClick={() => setHistoryPage(1)}>Go back to page 1</Button>
            )}
          </div>
        ) : (
          <>
            {myVoteHistory.map((vote, idx) => (
              <Card key={idx} className="hover:shadow-lg transition-shadow duration-300 border border-border/50 rounded-xl group">
              <CardContent className="flex flex-col md:flex-row justify-between items-start gap-6 p-6 md:p-8">
                
                {/* Left Side: Icon & Info */}
                <div className="flex items-start gap-4 w-full overflow-hidden">
                  <div className="p-3 bg-green-100 rounded-full flex-shrink-0 group-hover:bg-green-200 transition-colors">
                    <FileText className="w-6 h-6 text-green-700" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <h4 className="font-bold text-lg text-foreground truncate">{vote.electionname}</h4>
                    
                    <div className="text-sm text-muted-foreground flex flex-wrap items-center gap-2">
                      <span>Voted for:</span>
                      <span className="font-semibold text-primary truncate">{vote.candidatename}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-foreground">{vote.partyname || "Independent"}</span>
                    </div>
                    
                    {/* Blockchain Receipt */}
                    <div className="mt-3">
                      <p className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground mb-1">Blockchain Receipt</p>
                      <div className="p-3 bg-muted/50 rounded border text-xs font-mono text-muted-foreground break-all whitespace-pre-wrap w-full select-all hover:bg-muted cursor-pointer transition-colors"
                           title={vote.current_hash}
                           onClick={() => navigator.clipboard.writeText(vote.current_hash)}>
                        {vote.current_hash}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Side: Status & Date */}
                <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto gap-2 md:gap-3 mt-4 md:mt-0 pt-4 md:pt-0 border-t md:border-t-0">
                  <Badge variant="outline" className="text-green-700 border-green-300 bg-green-50 px-3 py-1 flex items-center gap-1.5 shadow-sm">
                    <CheckCircle className="w-4 h-4" /> Verified
                  </Badge>
                  <span className="text-xs text-muted-foreground font-medium">{new Date(vote.castedat).toLocaleDateString()}</span>
                </div>

              </CardContent>
            </Card>
            ))}

            {/* Pagination */}
            <div className="flex items-center justify-between pt-6 px-1">
              <Button 
                variant="outline" 
                onClick={() => setHistoryPage(prev => Math.max(prev - 1, 1))}
                disabled={historyPage === 1 || loadingHistory}
              >
                <ChevronLeft className="w-4 h-4 mr-2" /> Previous
              </Button>
              
              <span className="text-sm text-muted-foreground font-medium">Page {historyPage}</span>

              <Button 
                variant="outline" 
                onClick={() => setHistoryPage(prev => prev + 1)}
                disabled={myVoteHistory.length < ITEMS_PER_PAGE || loadingHistory}
              >
                Next <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </>
        )}
      </>
    )}
  </div>
</TabsContent>

          {/* --- TAB 3: PAST RESULTS --- */}
          <TabsContent value="results" className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-in-out outline-none">
             <div className="space-y-8 max-w-5xl mx-auto">
               {loadingDashboard ? <div className="flex justify-center py-4"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div> : null}
               
               {!loadingDashboard && pastResults.length === 0 && (
                 <div className="text-center py-16 bg-background rounded-xl border border-dashed shadow-sm">
                   <Trophy className="h-12 w-12 text-yellow-500 mx-auto mb-3 opacity-30" />
                   <h3 className="text-lg font-medium">No Results Declared</h3>
                   <p className="text-muted-foreground">Official results for completed elections will appear here.</p>
                 </div>
               )}

               {pastResults.map((election, index) => (
                 <Card key={index} className="overflow-hidden border-t-4 border-t-yellow-500 shadow-md bg-background hover:shadow-lg transition-shadow">
                   <CardHeader className="bg-gradient-to-r from-yellow-50/80 to-transparent pb-6 border-b">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                        <div>
                          <CardTitle className="text-xl">{election.name}</CardTitle>
                          <CardDescription className="mt-1">Results Declared: {new Date(election.endDate).toLocaleDateString()}</CardDescription>
                        </div>
                        <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-200 border-yellow-300 px-3 py-1 w-fit">
                           <Trophy className="w-3 h-3 mr-1" /> Official Results
                        </Badge>
                      </div>
                   </CardHeader>
                   
                   <CardContent className="pt-6">
                     <h4 className="text-xs font-bold text-muted-foreground mb-4 uppercase tracking-widest">Constituency Winners</h4>
                     
                     {(!election.winners || election.winners.length === 0) ? (
                        <p className="text-sm text-muted-foreground italic p-4 bg-muted/20 rounded text-center">
                           Detailed winner data is currently being processed.
                        </p>
                     ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                           {election.winners.map((winner, wIdx) => (
                             <div key={wIdx} className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:shadow-sm hover:border-yellow-400/50 transition-all">
                               <div className="flex-shrink-0 w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center text-yellow-600 border border-yellow-200 shadow-sm">
                                 <Trophy className="w-5 h-5" />
                               </div>
                               <div className="min-w-0">
                                 <p className="text-sm font-bold truncate text-foreground">{winner.candidate_name}</p>
                                 <p className="text-xs text-muted-foreground truncate">{winner.party_name}</p>
                                 <Badge variant="secondary" className="mt-1 text-[10px] px-1.5 h-5 border-gray-200">
                                   {winner.constituency_name}
                                 </Badge>
                               </div>
                             </div>
                           ))}
                        </div>
                     )}
                   </CardContent>
                 </Card>
               ))}
             </div>
          </TabsContent>

        </Tabs>
      </div>
      <Footer />
    </div>
  );
};

export default VoterDashboard;