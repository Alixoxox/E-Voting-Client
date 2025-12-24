import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle, AlertTriangle, ArrowLeft, UserCheck } from "lucide-react";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import client from "@/api/client";

const VotingPage = () => {
  const { electionId } = useParams();
  const navigate = useNavigate();
  
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Selection State
  const [selected, setSelected] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  
  // Success State (Receipt)
  const [voteReceipt, setVoteReceipt] = useState(null);

  // 1. Fetch Candidates on Load
  useEffect(() => {
    const fetchCandidates = async () => {
      try {
        setLoading(true);
        // Endpoint to fetch candidates for the specific election
        const res = await client.get(`/users/view/Candidates/${electionId}`);
        setCandidates(res.data);
      } catch (error) {
        console.error("Error fetching candidates:", error);
        toast.error(error.response?.data?.error || "Could not load candidates. You might not be eligible for this area.");
      } finally {
        setLoading(false);
      }
    };

    if (electionId) {
      fetchCandidates();
    }
  }, [electionId]);

  // 2. Handle Vote Submission
  const handleConfirm = async () => {
    if (!selected) return;
    
    setSubmitting(true);
    try {
      // Payload: Matches exactly what votesC.js expects
      const payload = {
        candidateParticipatingId: selected.candidateparticipatingid, // Case sensitive matching DB
        electionId: Number(electionId)
      };

      // FIX: Corrected API Endpoint from '/users/cast-vote' to '/users/cast/vote'
      const res = await client.post('/users/cast/vote', payload);

      // Success!
      setConfirmOpen(false);
      setVoteReceipt({
        hash: res.data.receiptCode, // Hash returned from backend
        candidateName: selected.name,
        partyName: selected.partyname
      });
      toast.success("Vote Cast Successfully! Receipt sent to email.");

    } catch (error) {
      console.error("Voting Error:", error);
      // Display the specific error from backend (e.g., "You have already voted")
      toast.error(error.response?.data?.error || "Failed to cast vote.");
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  // --- VIEW 1: SUCCESS RECEIPT ---
  if (voteReceipt) {
    return (
      <div className="min-h-screen flex flex-col bg-green-50/50">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-4">
          <Card className="max-w-md w-full shadow-xl border-green-200 animate-in fade-in zoom-in duration-300">
            <CardHeader className="text-center">
              <div className="mx-auto w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <CardTitle className="text-2xl text-green-800">Vote Confirmed!</CardTitle>
              <CardDescription>
                You voted for <strong>{voteReceipt.candidateName}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
  <div className="bg-white p-4 rounded border border-green-100 text-center shadow-sm">
    <p className="text-[10px] text-muted-foreground mb-1 uppercase tracking-wider font-semibold">
      Blockchain Receipt Hash
    </p>
    
    {/* FIX APPLIED HERE: added 'w-full' and 'whitespace-normal' to ensure break-all works */}
    <code   className="text-xs break-words overflow-hidden max-w-full font-mono text-gray-700 bg-gray-50 p-3 rounded block select-all"
>
  {voteReceipt.hash}
</code>
  </div>
  <p className="text-sm text-center text-muted-foreground">
    A confirmation email has been sent to you. Your vote is now immutable on the ledger.
  </p>
</CardContent>
            <CardFooter>
              <Button className="w-full" size="lg" onClick={() => navigate('/voter-dashboard')}>
                Return to Dashboard
              </Button>
            </CardFooter>
          </Card>
        </div>
        <Footer />
      </div>
    );
  }

  // --- VIEW 2: VOTING GRID ---
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Navbar />
      
      {/* Header Bar */}
      <div className="bg-white border-b py-4 sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-4 flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/voter-dashboard')}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
          <h1 className="text-xl font-bold">Cast Your Vote</h1>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 flex-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Loading Ballot Paper...</p>
          </div>
        ) : (
          <>
            {candidates.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-lg border border-dashed">
                <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
                <h3 className="text-lg font-bold">No Candidates Found</h3>
                <p className="text-muted-foreground max-w-md mx-auto mt-2">
                   There are no candidates contesting in your specific constituency for this election yet.
                </p>
                <Button className="mt-6" onClick={() => navigate('/voter-dashboard')}>Return to Dashboard</Button>
              </div>
            ) : (
              // CANDIDATE GRID
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 pb-24">
                {candidates.map(c => (
                  <Card 
                    key={c.id} 
                    className={`cursor-pointer transition-all hover:shadow-md relative overflow-hidden ${selected?.id === c.id ? 'ring-2 ring-primary border-primary bg-primary/5' : ''}`} 
                    onClick={() => setSelected(c)}
                  >
                    <CardHeader className="text-center pb-2">
                      <div className="w-24 h-24 mx-auto bg-gray-100 rounded-full mb-3 overflow-hidden border-2 border-white shadow-sm flex items-center justify-center">
                        {c.imageurl ? (
                          <img src={c.imageurl} alt={c.name} className="w-full h-full object-cover"/>
                        ) : (
                          <UserCheck className="w-10 h-10 text-gray-400" />
                        )}
                      </div>
                      <CardTitle className="text-lg">{c.name}</CardTitle>
                      <Badge variant="secondary" className="mt-1 w-fit mx-auto">{c.partyname || "Independent"}</Badge>
                    </CardHeader>
                    <CardContent className="text-center pt-0">
                       <p className="text-sm text-muted-foreground line-clamp-2">{c.manifesto || "No manifesto provided."}</p>
                    </CardContent>
                    <CardFooter>
                      <Button className="w-full" variant={selected?.id === c.id ? "default" : "outline"}>
                        {selected?.id === c.id ? <><CheckCircle className="w-4 h-4 mr-2" /> Selected</> : "Select Candidate"}
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
        
        {/* Floating Action Button Bar */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] flex justify-between items-center container mx-auto z-20">
          <div className="text-sm hidden md:block">
            {selected ? <span>Selected: <strong>{selected.name}</strong></span> : <span className="text-muted-foreground">Select a candidate to proceed</span>}
          </div>
          <Button size="lg" className="w-full md:w-auto px-8" disabled={!selected} onClick={() => setConfirmOpen(true)}>
            Proceed to Vote
          </Button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Vote</DialogTitle>
            <DialogDescription>
                Please review your selection carefully.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
             <div className="flex items-center gap-4 bg-secondary/20 p-4 rounded-lg">
                <div className="w-12 h-12 bg-gray-200 rounded-full overflow-hidden flex items-center justify-center">
                    {selected?.imageurl ? <img src={selected.imageurl} className="w-full h-full object-cover"/> : <UserCheck className="w-6 h-6 text-gray-500"/>}
                </div>
                <div>
                    <h4 className="font-bold text-lg">{selected?.name}</h4>
                    <p className="text-sm text-muted-foreground">{selected?.partyname}</p>
                </div>
             </div>
             <p className="text-sm text-destructive font-medium mt-4 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> 
                Warning: This action cannot be undone.
             </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={submitting}>Cancel</Button>
            <Button onClick={handleConfirm} disabled={submitting}>
                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Confirm & Cast Vote
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Footer />
    </div>
  );
};

export default VotingPage;