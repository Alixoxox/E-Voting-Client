import { useState, useEffect } from "react";
import { Users, LogOut, Plus, Activity, Image as ImageIcon, Trophy, Ticket, AlertTriangle, Eye, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useElection } from "@/contexts/ElectionContext";
import { toast } from "sonner";
import client from "@/api/client";
import { useNavigate } from "react-router-dom";

const PartyDashboard = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { addCandidate } = useElection();
  
  // --- STATE ---
  const [stats, setStats] = useState({ totalCandidates: 0, activeElections: 0, allocatedSeats: 0, wonSeats: 0 });
  const [candidates, setCandidates] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [wonSeats, setWonSeats] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard");
  
  // Dropdown Data
  const [provinces, setProvinces] = useState([]);
  const [cities, setCities] = useState([]);
  const [areas, setAreas] = useState([]);
  const [constituencies, setConstituencies] = useState([]);
  const [activeElectionsList, setActiveElectionsList] = useState([]);

  // Forms
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [candidateForm, setCandidateForm] = useState({
    name: "", email: "", cnic: "", province: "", city: "", area: "", imageFile: null
  });
  const [imagePreview, setImagePreview] = useState(null);

  // Allocation State
  const [isAllocateOpen, setIsAllocateOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [allocationForm, setAllocationForm] = useState({
    electionId: "", province: "", city: "", constituencyId: "" 
  });
  const [eligibilityError, setEligibilityError] = useState(null);

  // View Seats State
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [viewAllocations, setViewAllocations] = useState([]);
  const [loadingAllocations, setLoadingAllocations] = useState(false);

  // --- INITIAL FETCH ---
  useEffect(() => {
    fetchData();
    fetchDropdowns();
    fetchActiveElections();
    fetchWonSeats(); 
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, candRes, actRes] = await Promise.all([
        client.get('/parties/stats'),
        client.get('/parties/candidates'),
        client.get('/parties/recent-activity')
      ]);
      setStats(statsRes.data);
      setCandidates(candRes.data);
      setRecentActivity(actRes.data);
    } catch (e) { console.error(e); }
  };

  const fetchWonSeats = async () => {
    try {
        const res = await client.get('/parties/candidates/won-seats');
        // Handle API returning array vs object wrapper
        setWonSeats(Array.isArray(res.data) ? res.data : (res.data.seats || []));
    } catch (e) { console.error(e); }
  };
  
  const fetchActiveElections = async () => {
    try {
      const res = await client.get('/public/active/Elections'); 
      setActiveElectionsList(res.data);
    } catch (e) { console.error(e); }
  };

  const fetchDropdowns = async () => {
    try {
      const [p, c, a, constRes] = await Promise.all([
        client.get('/public/province'),
        client.get('/public/cities'),
        client.get('/public/areas'),
        client.get('/public/constituencies')
      ]);
      setProvinces(p.data);
      setCities(c.data);
      setAreas(a.data);
      setConstituencies(constRes.data);
    } catch (e) { console.error(e); }
  };

  // --- HELPERS ---
  // Robustly gets location string handling different casing (provinceId vs provinceid)
  const getCandidateLocation = (c) => {
    let pName = c.province || c.provinceName;
    let cName = c.city || c.cityName;
    let aName = c.area || c.areaName;
    
    if (!pName || !isNaN(pName)) { 
        const found = provinces.find(p => p.id === (c.provinceId || c.provinceid)); 
        if (found) pName = found.name; 
    }
    if (!cName || !isNaN(cName)) { 
        const found = cities.find(city => city.id === (c.cityId || c.cityid)); 
        if (found) cName = found.name; 
    }
    if (!aName || !isNaN(aName)) { 
        const found = areas.find(area => area.id === (c.areaId || c.areaid)); 
        if (found) aName = found.name; 
    }
    
    if (pName && cName && aName) return `${pName} - ${cName}, ${aName}`;
    return "Location info unavailable";
  };

  const handleLogout = () => {
    logout(); 
    navigate('/'); 
  };

  // --- HANDLERS ---
  const handleElectionChange = (electionIdStr) => {
    const electionId = Number(electionIdStr);
    const election = activeElectionsList.find(e => e.id === electionId);
    
    let newProvinceId = "";
    let errorMsg = null;
    
    if (election && selectedCandidate) {
        // Handle Case Sensitivity from DB
        const seatType = (election.seatType || election.seattype || "").toLowerCase();

        if (seatType === "provincial") {
            // FIX: Check 'provincename' (from your API log) or fallback to 'province'
            const electionProvinceName = election.provincename || election.province?.name || election.province;
            
            // Resolve Candidate Province Name
            let candProvince = selectedCandidate.province;
            if (!candProvince || !isNaN(candProvince)) {
                 const found = provinces.find(p => p.id === (selectedCandidate.provinceId || selectedCandidate.provinceid));
                 if (found) candProvince = found.name;
            }

            // Normalization for comparison (trim and lowercase)
            const normElecProv = (electionProvinceName || "").trim().toLowerCase();
            const normCandProv = (candProvince || "").trim().toLowerCase();

            if (normCandProv !== normElecProv) {
                errorMsg = `CRITICAL: Candidate is from '${candProvince}', but election is for '${electionProvinceName}'.`;
            } else {
                // Auto-select province
                const provObj = provinces.find(p => p.name.toLowerCase() === normElecProv);
                if (provObj) newProvinceId = String(provObj.id);
            }
        }
    }
    // Reset downstream fields
    setAllocationForm(prev => ({ ...prev, electionId: electionIdStr, province: newProvinceId, city: "", constituencyId: "" }));
    setEligibilityError(errorMsg);
  };

  const handleKickCandidate = async (candidateId) => {
    if (!window.confirm("Are you sure you want to remove this candidate? This will delete their account and all data. This action cannot be undone.")) return;

    try {
      await client.delete(`/parties/kick/candidate/${candidateId}`);
      toast.success("Candidate removed successfully");
      fetchData(); 
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.error || "Failed to remove candidate");
    }
  };

  // --- FILTERS ---
  
  // 1. Filter Provinces (Lock if Provincial Election)
  const getVisibleProvinces = () => {
    if (!allocationForm.electionId) return provinces;
    const election = activeElectionsList.find(e => String(e.id) === allocationForm.electionId);
    if (!election) return provinces;
    
    const seatType = (election.seatType || election.seattype || "").toLowerCase();

    if (seatType === 'provincial') {
        // FIX: Use 'provincename' here too
        const pName = election.provincename || election.province?.name || election.province;
        return provinces.filter(p => p.name.toLowerCase() === (pName || "").toLowerCase());
    }
    return provinces;
  };

  // 2. Filter Cities based on selected Province
  const allocFilteredCities = cities.filter((c) => {
    if (!allocationForm.province) return false;
    const pId = c.provinceid || c.provinceId; 
    return String(pId) === allocationForm.province;
  });
  
 // 3. Filter Constituencies (Robust Logic)
 const allocFilteredConstituencies = constituencies.filter((constituency) => {
  // 1. Filter by Seat Type (National vs Provincial)
  const election = activeElectionsList.find(e => String(e.id) === allocationForm.electionId);
  if (election) {
      const electType = (election.seatType || election.seattype || "").toLowerCase();
      const constType = (constituency.seatType || constituency.seattype || "").toLowerCase();
      if (electType !== constType) return false;
  }

  // 2. Filter by Geography
  
  // Case A: City is selected -> Strict City Match
  if (allocationForm.city) {
      const cId = constituency.cityid || constituency.cityId;
      return String(cId) === allocationForm.city;
  }

  // Case B: Only Province is selected -> Show all seats in that Province
  if (allocationForm.province) {
      // We need to check if the constituency belongs to this province.
      // Since constituency objects don't always have provinceId directly, 
      // we might need to rely on the city->province link if available.
      
      // If backend provides provinceId on constituency (best case):
      const pId = constituency.provinceId || constituency.provinceid;
      if (pId) return String(pId) === allocationForm.province;

      // Fallback: Check if its city belongs to the selected province
      const city = cities.find(c => c.id === (constituency.cityid || constituency.cityId));
      if (city) {
          return String(city.provinceid || city.provinceId) === allocationForm.province;
      }
  }

  // Default: If no filters selected, show nothing (or all, depending on preference)
  return false;
});
  // Filters for Add Candidate Form
  const filteredCities = cities.filter((c) => {
    const p = provinces.find((prov) => prov.name === candidateForm.province);
    const pId = c.provinceid || c.provinceId;
    return p && String(pId) === String(p.id);
  });
  
  const filteredAreas = areas.filter((a) => {
    const c = cities.find((city) => city.name === candidateForm.city);
    const cId = a.cityid || a.cityId;
    return c && String(cId) === String(c.id);
  });

  // --- SUBMIT HANDLERS ---
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) { setCandidateForm(prev => ({ ...prev, imageFile: file })); setImagePreview(URL.createObjectURL(file)); }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    await addCandidate(candidateForm);
    setIsAddOpen(false);
    fetchData(); 
    setCandidateForm({ name: "", email: "", cnic: "", province: "", city: "", area: "", imageFile: null });
    setImagePreview(null);
  };

  const handleAllocationSubmit = async (e) => {
    e.preventDefault();
    if (eligibilityError) return;
    if (!selectedCandidate || !allocationForm.electionId || !allocationForm.constituencyId) {
      toast.error("Please fill all fields");
      return;
    }
    try {
      await client.post('/parties/candidate/fighting/constituency', {
        candidateId: selectedCandidate.id,
        electionId: Number(allocationForm.electionId),
        constituencyId: Number(allocationForm.constituencyId)
      });
      toast.success("Ticket allocated successfully!");
      setIsAllocateOpen(false);
      setAllocationForm({ electionId: "", province: "", city: "", constituencyId: "" });
      fetchData(); 
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to allocate seat");
    }
  };

  const openAllocationModal = (candidate) => {
    setSelectedCandidate(candidate);
    setIsAllocateOpen(true);
    setEligibilityError(null);
    setAllocationForm({ electionId: "", province: "", city: "", constituencyId: "" });
  };

  const openViewModal = async (candidate) => {
    setSelectedCandidate(candidate);
    setIsViewOpen(true);
    setLoadingAllocations(true);
    try {
        const res = await client.get(`/parties/candidate/${candidate.id}/allocations`);
        setViewAllocations(res.data);
    } catch (error) {
        console.error(error);
        toast.error("Failed to load allocations");
    } finally {
        setLoadingAllocations(false);
    }
  };

  // --- RENDER FUNCTIONS ---
  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Candidates</CardTitle></CardHeader><CardContent className="text-3xl font-bold">{stats.totalCandidates || 0}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Active Elections</CardTitle></CardHeader><CardContent className="text-3xl font-bold">{stats.activeElections || 0}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Allocated Seats</CardTitle></CardHeader><CardContent className="text-3xl font-bold">{stats.allocatedSeats || 0}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Won Seats</CardTitle></CardHeader><CardContent className="text-3xl font-bold">{stats.wonSeats || 0}</CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Recent Activity</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentActivity.length > 0 ? recentActivity.map((act, i) => (
              <div key={i} className="flex justify-between border-b pb-2 last:border-0">
                <div>
                    <span className="font-semibold block text-sm">{act.message}</span>
                    <span className="text-xs text-muted-foreground">Action: {act.action} • By: {act.actor}</span>
                </div>
                <span className="text-sm text-muted-foreground">{new Date(act.createdAt).toLocaleDateString()}</span>
              </div>
            )) : <p className="text-muted-foreground text-sm">No recent activity.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderCandidates = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">My Candidates</h2>
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" /> Add Candidate</Button></DialogTrigger>
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
             <DialogHeader><DialogTitle>Register Candidate</DialogTitle></DialogHeader>
             <form onSubmit={handleAddSubmit} className="space-y-4 mt-4">
              <div className="flex gap-4 items-center">
                <div className="w-20 h-20 bg-secondary rounded-full overflow-hidden flex items-center justify-center border">
                  {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover" /> : <ImageIcon className="text-muted-foreground w-8 h-8" />}
                </div>
                <Input type="file" accept="image/*" onChange={handleImageChange} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Name</Label><Input value={candidateForm.name} onChange={e => setCandidateForm({...candidateForm, name: e.target.value})} required /></div>
                <div className="space-y-2"><Label>CNIC</Label><Input value={candidateForm.cnic} onChange={e => setCandidateForm({...candidateForm, cnic: e.target.value})} placeholder="XXXXX-XXXXXXX-X" required /></div>
              </div>
              <div className="space-y-2"><Label>Email</Label><Input type="email" value={candidateForm.email} onChange={e => setCandidateForm({...candidateForm, email: e.target.value})} required /></div>
              <div className="space-y-2"><Label>Province</Label>
                <Select value={candidateForm.province} onValueChange={v => setCandidateForm({...candidateForm, province: v, city: "", area: ""})}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>{provinces.map((p) => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>City</Label>
                    <Select disabled={!candidateForm.province} value={candidateForm.city} onValueChange={v => setCandidateForm({...candidateForm, city: v, area: ""})}>
                        <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>{filteredCities.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div className="space-y-2"><Label>Area</Label>
                    <Select disabled={!candidateForm.city} value={candidateForm.area} onValueChange={v => setCandidateForm({...candidateForm, area: v})}>
                        <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                        <SelectContent>{filteredAreas.map((a) => <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
              </div>
              <Button type="submit" className="w-full">Submit</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* --- ALLOCATION MODAL --- */}
        <Dialog open={isAllocateOpen} onOpenChange={setIsAllocateOpen}>
           <DialogContent>
               <DialogHeader>
                <DialogTitle>Assign Ticket</DialogTitle>
                {selectedCandidate && <p className="text-sm text-muted-foreground capitalize">For: {selectedCandidate.name} ({getCandidateLocation(selectedCandidate)})</p>}
            </DialogHeader>
            <form onSubmit={handleAllocationSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Election</Label>
                <Select value={allocationForm.electionId} onValueChange={handleElectionChange}>
                  <SelectTrigger><SelectValue placeholder="Select Active Election" /></SelectTrigger>
                  <SelectContent>
                    {activeElectionsList.length > 0 ? 
                      activeElectionsList.map(e => <SelectItem key={e.id} value={String(e.id)}>{e.name} ({e.seatType || e.seattype})</SelectItem>) 
                      : <div className="p-2 text-sm">No Active Elections</div>
                    }
                  </SelectContent>
                </Select>
              </div>

              {eligibilityError && (
                <Alert variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertTitle>Eligibility Error</AlertTitle><AlertDescription>{eligibilityError}</AlertDescription></Alert>
              )}
              
              <div className="space-y-2">
                <Label>Province</Label>
                <Select disabled={!allocationForm.electionId || !!eligibilityError} value={allocationForm.province} onValueChange={v => setAllocationForm({...allocationForm, province: v, city: "", constituencyId: ""})}>
                  <SelectTrigger><SelectValue placeholder="Select Province" /></SelectTrigger>
                  <SelectContent>{getVisibleProvinces().map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>City</Label>
                <Select disabled={!allocationForm.province || !!eligibilityError} value={allocationForm.city} onValueChange={v => setAllocationForm({...allocationForm, city: v, constituencyId: ""})}>
                  <SelectTrigger><SelectValue placeholder="Select City" /></SelectTrigger>
                  <SelectContent>
                      {allocFilteredCities.length > 0 ? 
                        allocFilteredCities.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>) 
                        : <div className="p-2 text-sm text-muted-foreground">No cities found in this province</div>
                      }
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
  <Label>Constituency (Seat)</Label>
  <Select 
    // Disable only if Election is not selected. 
    // Enable even if City is empty (so user can see all seats in Province if they want)
    disabled={!allocationForm.electionId || !allocationForm.province || !!eligibilityError} 
    value={allocationForm.constituencyId} 
    onValueChange={v => setAllocationForm({...allocationForm, constituencyId: v})}
  >
    <SelectTrigger><SelectValue placeholder="Select Constituency" /></SelectTrigger>
    <SelectContent>
      {allocFilteredConstituencies.length > 0 ? 
          allocFilteredConstituencies.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name} ({c.code || "Seat"})</SelectItem>) 
          : <div className="p-2 text-sm text-muted-foreground">No matching seats found</div>
      }
    </SelectContent>
  </Select>
</div>
              
              <Button type="submit" className="w-full" disabled={!!eligibilityError}>Allocate Seat</Button>
            </form>
           </DialogContent>
        </Dialog>

        {/* --- VIEW SEATS MODAL --- */}
        <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Active Allocations</DialogTitle>
                    {selectedCandidate && <p className="text-sm text-muted-foreground">Tickets assigned to {selectedCandidate.name}</p>}
                </DialogHeader>
                <div className="mt-4">
                    {loadingAllocations ? (
                        <div className="text-center py-4 text-muted-foreground">Loading...</div>
                    ) : viewAllocations.length > 0 ? (
                        <Table>
                            <TableHeader>
                                <TableRow><TableHead>Election</TableHead><TableHead>Type</TableHead><TableHead>Constituency</TableHead><TableHead>Status</TableHead></TableRow>
                            </TableHeader>
                            <TableBody>
                                {viewAllocations.map((alloc) => (
                                    <TableRow key={alloc.id}>
                                        <TableCell>{alloc.election_name}</TableCell>
                                        <TableCell><Badge variant="outline">{alloc.seatType || alloc.seattype}</Badge></TableCell>
                                        <TableCell className="font-semibold">{alloc.constituency_name} ({alloc.constituency_code})</TableCell>
                                        <TableCell>
                                            <span className={`text-xs px-2 py-1 rounded-full ${alloc.election_status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>{alloc.election_status}</span>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <div className="text-center py-8 text-muted-foreground border rounded-md bg-gray-50">
                            <Ticket className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                            <p>No seats allocated to this candidate yet.</p>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
      </div>

      <Card>
        <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>CNIC</TableHead><TableHead>Home Location</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>
            {candidates.map((c) => (
                <TableRow key={c.id}>
                <TableCell className="flex items-center gap-2 capitalize">
                    {(c.imageurl || c.imageUrl) && (
                      <img src={c.imageurl || c.imageUrl} alt={c.name} className="w-8 h-8 rounded-full object-cover" />
                    )}
                    {c.name}
                </TableCell>
                <TableCell>{c.cnic}</TableCell>
                <TableCell className="capitalize">{getCandidateLocation(c)}</TableCell>
                <TableCell className="text-right space-x-2">
                  <Button variant="ghost" size="sm" onClick={() => openViewModal(c)} title="View Seats">
                    <Eye className="w-4 h-4 text-blue-600" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => openAllocationModal(c)}>
                    <Ticket className="w-4 h-4 mr-2" /> Assign
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => handleKickCandidate(c.id)} title="Remove Candidate">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </TableCell>
                </TableRow>
            ))}
            </TableBody>
        </Table>
      </Card>
    </div>
  );

  const renderWonSeats = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Won Seats</h2>
      <Card>
        <Table>
          <TableHeader><TableRow><TableHead>Constituency</TableHead><TableHead>Election</TableHead><TableHead>Votes</TableHead></TableRow></TableHeader>
          <TableBody>
            {wonSeats.length > 0 ? wonSeats.map((ws, index) => (
              <TableRow key={index}>
                <TableCell className="font-medium">{ws.constituency_name}</TableCell>
                <TableCell>{ws.election_name}</TableCell>
                <TableCell>{ws.totalvotes}</TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={3} className="text-center h-24 text-muted-foreground">No seats won yet.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-gray-50/50">
      <aside className="w-64 bg-white border-r h-screen sticky top-0 flex flex-col shadow-sm z-10">
        <div className="p-6 border-b"><h2 className="font-bold text-2xl text-primary tracking-tight">Party Panel</h2></div>
        <div className="flex-1 p-4 space-y-2 py-6 overflow-y-auto">
          <Button variant={activeTab === 'dashboard' ? "secondary" : "ghost"} className={`w-full justify-start ${activeTab === 'dashboard' ? 'bg-primary/10 text-primary' : ''}`} onClick={() => setActiveTab('dashboard')}><Activity className="mr-3 h-5 w-5"/> Dashboard</Button>
          <Button variant={activeTab === 'candidates' ? "secondary" : "ghost"} className={`w-full justify-start ${activeTab === 'candidates' ? 'bg-primary/10 text-primary' : ''}`} onClick={() => setActiveTab('candidates')}><Users className="mr-3 h-5 w-5"/> Candidates</Button>
          <Button variant={activeTab === 'wonseats' ? "secondary" : "ghost"} className={`w-full justify-start ${activeTab === 'wonseats' ? 'bg-primary/10 text-primary' : ''}`} onClick={() => { setActiveTab('wonseats'); fetchWonSeats(); }}><Trophy className="mr-3 h-5 w-5"/> Won Seats</Button>
        </div>
        <div className="p-4 border-t bg-gray-50">
          <Button variant="ghost" className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10" onClick={handleLogout}><LogOut className="mr-3 h-5 w-5"/> Logout</Button>
        </div>
      </aside>
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          {activeTab === 'dashboard' && renderDashboard()}
          {activeTab === 'candidates' && renderCandidates()}
          {activeTab === 'wonseats' && renderWonSeats()}
        </div>
      </main>
    </div>
  );
};

export default PartyDashboard;