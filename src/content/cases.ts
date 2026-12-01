import { type CaseDefinition, type Character, type Puzzle, categories, puzzleTypes, summarize } from "./model";

type Pair = [title: string, text: string];
type Person = [name: string, role: string, statement: string, followup: string];
type Challenge = [type: Puzzle["type"], prompt: string, answer: string, alternate: string, distractor: string, hint: string];
type Story = {
  title: string; slug: string; category: number; artwork: CaseDefinition["artwork"]; synopsis: string;
  scenes: [string, string, string]; people: [Person, Person, Person, Person?]; culprit: 0 | 1 | 2;
  clues: [Pair, Pair, Pair, Pair, Pair, Pair, Pair, Pair];
  challenges: [Challenge, Challenge]; events: [string, string, string];
  reasoning: [correct: string, falseTheory: string, falseTheory: string]; reveal: string;
  badge: string;
};

const stories: Story[] = [
  {
    title: "The Midnight Heist", slug: "the-midnight-heist", category: 0, artwork: "diamond", badge: "The Night Watch",
    synopsis: "A priceless red diamond vanishes from a museum at midnight. The display is intact and the last person to see the gem insists it never left.",
    scenes: ["Rain tracks across the marble of the Ashcombe Museum. Director Nera Vale meets you by the velvet rope. The display is empty, yet its clock has kept running. Start with the records left at closing.", "In the basement, the restoration room smells of beeswax and wet wool. Two inventories use the word 'original' for different objects. Work out which one was actually in the gallery.", "The outgoing archive cart is parked by the loading passage. Reconstruct the movements leading up to the alarm, then confront the person who arranged the switch."],
    people: [
      ["Ivo Marsh", "Night guard", "I stood at the east gate from the blackout until the alarm. A delivery driver kept complaining about the rain.", "The shelter camera records both of us continuously. You can ask the driver about the museum clock being slow."],
      ["Nera Vale", "Museum director", "The gem never left that gallery while I was there. I signed the incoming inventory myself.", "That signature was applied when we opened the shipment. I didn't see what happened on the pedestal later."],
      ["Mara Ellin", "Restoration lead", "I was moving an empty frame on the archive cart. The diamond was far too valuable for my department.", "The wax seal on my transfer receipt is genuine, but it was stamped before I added the frame."],
      ["Bennet Shaw", "Delivery driver", "I was waiting in the shelter to sign for a frame. The rain was coming in sideways.", "Ivo stayed with me through the alarm. Nothing heavy had reached the shelter when it rang."],
    ], culprit: 2,
    clues: [
      ["Gallery clock and alarm", "The clock reads 00:00 in the alarm printout. A station time signal on the same record reads 00:07. The gallery clock runs seven minutes slow."],
      ["Closing photograph", "At 23:40 station time, a side photograph shows a red gem with a small silver inclusion. The square reflection in the glass is a lamp, not damage."],
      ["East gate contact sheet", "The gate camera shows Ivo and the delivery driver in the shelter from 23:43 to 00:10 without interruption."],
      ["Restoration inventory", "The resin display copy is marked R6 and has no inclusion. The original is marked A1. The copy was checked out to Mara at 23:48."],
      ["Gallery test photograph", "At 23:56 the gallery lamp test shows a red stone marked R6. The image is sharp enough to read the base. The pedestal is still closed at midnight."],
      ["Loading passage scale", "At 00:02, Mara's frame consignment weighed 1.68 kg. The frame alone weighed 1.52 kg. The catalog lists the gem and its case sleeve at 0.16 kg."],
      ["Wax seal and transfer slip", "Mara signed the 00:02 archive transfer. A fresh wax line crosses the paper, over a broken older impression."],
      ["Recovered frame sleeve", "An archive assistant opens the loose backing. The padded sleeve inside carries A1. Its red stone has the silver inclusion from the closing photograph."],
    ],
    challenges: [
      ["Number sequence", "Which station time corresponds to the alarm on the gallery clock?", "00:07", "23:53", "00:00", "The gallery clock falls behind the station clock."],
      ["Document comparison", "Which catalog mark appears in the 23:56 lamp test?", "R6", "A1", "Neither mark", "Compare the glass photograph to the restoration inventory."],
    ],
    events: ["The original is visible in the closing photograph", "The lamp test captures the display copy", "The archive frame is weighed in the loading passage"],
    reasoning: ["A copy took the original's place before a signed transfer concealed the stone.", "The security alarm was the moment the original left the display.", "The director switched the gem when the shipment arrived."],
    reveal: "Mara checked out the resin copy and installed it before the lamp test. She hid the original behind the frame backing and signed the outgoing transfer. The 160-gram discrepancy and recovered A1 sleeve independently confirm the route. The later alarm signaled an empty display, long after the original had moved.", 
  },
  {
    title: "Room 307", slug: "room-307", category: 0, artwork: "door", badge: "Third Floor Witness",
    synopsis: "A hotel guest vanishes during a storm. His shoes are dry, his key sits on the desk, and three strangers insist they saw him leave.",
    scenes: ["Grey surf batters the windows of the Larch Hotel. Room 307 was locked from the corridor when the night porter arrived. Three people report a departure, but their view of the lobby wasn't the same.", "A renovation folder in the service office mentions an obsolete linen route. Compare the hotel's public account with records made by staff who work behind the guest corridors.", "The breakfast trolley turns out to have an unusual custody record. Trace where it stopped and whom it was meant to carry."],
    people: [
      ["Elin Pike", "Night porter", "I saw the guest's yellow raincoat through patterned glass. The coat crossed the lobby just before seven.", "The lobby lost power. I was looking toward a bright doorway and made out a coat, rather than a face."],
      ["Rafe Pell", "Newspaper clerk", "I delivered the paper to 307 at six twenty. The occupant tipped me through the service hatch.", "He asked whether outside deliveries still use the laundry bay."],
      ["Nessa Vell", "Laundry supervisor", "I sent out an empty breakfast trolley. The guest's laundry was still upstairs.", "My route book was made for the old hotel. I haven't changed the page numbering."],
    ], culprit: 2,
    clues: [
      ["Rain gauge", "The east courtyard received 28 mm of rain between 06:00 and 07:00. Anyone using the uncovered east gate would have been soaked."],
      ["Guest's dry shoes", "Two pairs remain in the room. Neither is wet. A theatre receipt in a shoe lists a yellow costume loan in the porter’s name."],
      ["Door latch record", "The room key was deposited inside at 06:25. A note on linen delivery says the service hatch can be opened independently by staff."],
      ["Renovation map", "A linen connection marked B joins room 307 to the sheltered laundry bay. Routes A and C pass outdoors."],
      ["Laundry route book", "A dawn delivery ticket from 307 is marked B. Nessa's initial is beside the 06:31 collection."],
      ["Scale ticket", "At 06:36, the breakfast trolley was 71 kg heavier than its listed empty weight. The allowance sheet lists unloaded carts only."],
      ["Shelter desk message", "At 06:50, the guest signed the shelter register with his room number and wrote, 'Nessa brought me through the linen route. No reporters, please.'"],
      ["Borrowed coat return", "The porter returned the yellow coat at 07:05. In the rain footage a theatre volunteer is carrying it to the covered taxi stand."],
    ],
    challenges: [
      ["Document comparison", "Which visible detail gave rise to the lobby sightings?", "The yellow coat", "The dry shoes", "The room key", "One witness describes clothing through patterned glass."],
      ["Map navigation", "Which route links the room to a sheltered exit?", "Route B", "Route A", "Route C", "Compare the renovation map and the route book."],
    ],
    events: ["The guest returns the room key", "The laundry trolley is collected", "The guest signs the shelter register"],
    reasoning: ["A service route and falsely declared empty trolley let the guest leave privately.", "The porter carried the guest through the open lobby.", "The guest walked out through the exposed gate and returned his shoes."],
    reveal: "Nessa honored the guest's request to get away from reporters. She used the linen connection and recorded an occupied trolley as empty. His signed shelter message confirms he left voluntarily. The coat sighting was a coincidence made persuasive by the blackout.",
  },
  {
    title: "The Silent Letter", slug: "the-silent-letter", category: 0, artwork: "letter", badge: "Keeper of the Postmark",
    synopsis: "An unsigned letter arrives at a bookshop thirteen years after it was written. Its coded message names a witness whose testimony never reached the archive.",
    scenes: ["A brass bell announces a letter in a bookshop with only one door. A note on the envelope says the alphabet travels in pairs. The owner lets you open the morning mail under the reading lamp.", "The west shelves are full of books about a flood, except for a conspicuously narrow gap. The city and the shop each kept a copy of their transaction.", "A recorded oral history and a ledger put two rival explanations to the test. Establish which witness arranged the delayed delivery and what the letter was meant to preserve."],
    people: [
      ["Tamsin Rey", "Bookseller", "The envelope came with a usual delivery. I hadn't seen that particular paper since the flood.", "My register says Ora used the west shelves for what she called unfinished testimony."],
      ["Ora Finch", "Retired printmaker", "I used the red stamp for dates I could stand behind. It stayed here until the lamplight sale.", "Read the recording lid: my initials are there because I printed the label. Check whether my voice matches the city copy."],
      ["Deren Holt", "City archivist", "We had no statement from anyone we could verify. The archive copy stayed blank.", "The registry closed at noon the day of the flood. Late depositors had to arrange an independent witness."],
    ], culprit: 1,
    clues: [
      ["Paired alphabet", "For this fictional cipher W becomes D, E becomes V, S becomes H and T becomes G. The pairs can be read in either direction."],
      ["Envelope window", "The only printed code is DVHG. The postmark is marked release year +13; its tiny lower notch matches a red stamp."],
      ["Retail postal receipt", "The fee was prepaid for delayed local delivery; Deren's office uses a different registry stamp."],
      ["Shelf register", "An unfinished testimony packet was left at the west shelves for witness code OF, never transferred to the city."],
      ["Voice index", "Tamsin is indexed TR, Ora is OF and Deren is DH. Archived reference samples are kept in a separate public ledger."],
      ["Recording transcript", "'I am Ora Finch. I witnessed documents being moved before the flood. Release this after the family trust opens. They should have both accounts.'"],
      ["Trust calendar", "The family trust opened thirteen years after the original letter date. The release agreement required a witness's parcel to avoid city custody."],
      ["Stamp custody card", "Ora checked out the red stamp for the letter. The notch on the card impression matches the envelope."],
    ],
    challenges: [
      ["Substitution cipher", "Decode DVHG with the paired alphabet.", "WEST", "EAST", "NORTH", "Look up each letter independently. D pairs with W."],
      ["Evidence matching", "Whose reference initials match the shelf register?", "Ora Finch", "Tamsin Rey", "Deren Holt", "Find OF in the voice index."],
    ],
    events: ["The independent testimony is recorded", "The delayed letter is deposited", "The family trust opens and the letter is released"],
    reasoning: ["An independent delayed delivery kept the testimony available when the family trust opened.", "The city archivist released the letter to prove the city copy was complete.", "A bookseller wrote the letter after the trust opened to attract customers."],
    reveal: "Ora wrote and prepaid the letter after recording her testimony. The west shelves held the witness packet, indexed under her initials. The trust calendar explains the delay and her stamp connects the parcel to the original arrangement.",
  },
  {
    title: "The Stolen Portrait", slug: "the-stolen-portrait", category: 0, artwork: "frame", badge: "Underpainting",
    synopsis: "A celebrated portrait comes back from conservation with one detail missing.",
    scenes: ["The sitter's silver earring has always caught the afternoon light. Today it seems to swallow it.", "Open the conservation ledgers and compare the sitter’s studio proofs.", "A rehearsal for a traveling exhibition may explain the switch."],
    people: [["Orin Hale","Framer","I changed the backing only.","The original never needed fresh canvas."],["Sal Evers","Registrar","I stamped the travel inventory.","Look for where the reverse labels disagree."],["Ida Chao","Scenic painter","I built an empty rehearsal crate.","We were asked to test the humidity sleeve."]], culprit: 2,
    clues: [["Sitter’s proof","Only the original has a small violet mark behind the right ear."],["Gallery close-up","The displayed face has a plain grey field behind both ears."],["Frame invoice","The frame was resealed without canvas work."],["Rehearsal schedule","The scenic painter received the ink listed as V3 for a replica."],["Paint chip grid","V3 is violet, M2 is umber and D4 is grey."],["Reverse photographs","The travel canvas bears the old maker’s seal. The gallery canvas bears a modern supplier mark."],["Humidity logger","Ida signed a transfer to a rehearsal sleeve at 15:12."],["Crate inspection","The rehearsal crate contains the old seal and violet signature together."]],
    challenges: [["Hidden object","What small mark should be visible near the sitter’s right ear?","Violet mark","Grey field","Maker’s seal","Check the photographer’s proof."],["Color sequence","What color does V3 denote?","Violet","Grey","Umber","The paint chip grid is a legend."]],
    events: ["The proof records the violet mark","Ida transfers the canvas","The gallery portrait is photographed after its return"],
    reasoning: ["The scenic painter placed the original in her rehearsal crate and left the copy in its frame.","The registrar concealed an earring in the shipping ledger.","A backing repair erased the original painter’s signature."],
    reveal: "Ida moved the original into the rehearsal sleeve to test transport conditions. Her signed logger, the old seal and the violet mark show that the original is in the rehearsal crate.", 
  },
  {
    title: "The Empty Safe", slug: "the-empty-safe", category: 0, artwork: "safe", badge: "Shelved Record",
    synopsis: "A clockwork bird vanishes from a locked cabinet. Its custody card suggests it was never put inside.",
    scenes: ["The cabinet has an undisturbed museum seal. Its padded shelf is empty.", "The registrar kept duplicate custody cards for drills. Distinguish the paper drill from tonight’s exhibition.", "The sound of a clockwork wing has been reported in the education wing."],
    people: [["Pia Sato","Registrar","I rehearsed with an unweighted card.","Live objects have a second line for weight."],["Wren Ames","Teacher","I signed out a bird for my class.","I thought the drill and the object shared a tag."],["Dax Low","Night attendant","The seal was complete when I came on.","No cabinet was opened on my shift."]], culprit: 1,
    clues: [["Cabinet seal","A timestamped closing photo shows the same continuous museum seal present now."],["Drill card","The training card shows BIRD and a blank weight box."],["Cabinet floor image","Through the cabinet glass, a closing picture shows the cushion already empty."],["Live custody card","The live item at 430 g was sent to the classroom tray marked OWL."],["Training lexicon","OWL is Education; FOX is Gallery; MOTH is Stores."],["Classroom booking","Wren booked tray OWL on the day of the drill."],["Workshop return slip","The only toy replica stayed in the workshop."],["Classroom inspection","The bird in OWL has the maker’s live catalog number stamped under a wing."]],
    challenges: [["Document comparison","Which card has a weight for the live item?","Live custody card","Drill card","Booking card","A live card carries a second line."],["Symbol matching","Where does OWL send a tray?","Education","Gallery","Stores","Use the training lexicon."]],
    events: ["Wren books the classroom tray","The live item is sent to OWL","The attendant sees the intact seal"],
    reasoning: ["The classroom received the live item before the empty cabinet was sealed.","The attendant opened and replaced the seal.","The drill card proves the bird was always an unmarked replica."],
    reveal: "Wren received the live bird because the rehearsal and live tags shared a name. The signed route and catalog number independently establish where it went.",
  },
  {
    title: "The Last Passenger", slug: "the-last-passenger", category: 0, artwork: "train", badge: "Baggage Claim",
    synopsis: "An empty train arrives carrying a newly punched ticket and a case full of seeds.",
    scenes: ["A ticket with no passenger lies on a navy seat.", "In the station greenhouse, three labels name plants that cannot survive the same journey.", "An experimental mail route explains why the ticket is punched."],
    people: [["Mika Lane","Botanist","My seeds came by rail.","The frost report explains the dry cloth."],["Ander Cole","Conductor","I punched the orphan ticket manually.","There was nowhere else to stamp an experimental waybill."],["June Sol","Signal clerk","My night log records a clear track.","The spur was reserved for freight."]], culprit: 1,
    clues: [["Orphan ticket","A triangular punch sits in the luggage corner."],["Ticket legend","Triangle is parcels, circle is passenger, square is invalid."],["Seed case","Dry felt wraps nursery seeds in three compartments."],["Freight forecast","Frost was expected on the open spur after 22:00."],["Freight orders","A felt-lined passenger carriage was approved to move nursery parcels under ticket code TRI."],["Service chat transcript","Ander volunteered to carry the seed parcel on the passenger carriage."],["Final manifest","The passenger count is zero, the seed parcel count is one."],["Greenhouse ledger","Mika accepted nursery delivery under the exact orphan ticket number."]],
    challenges: [["Symbol matching","What does the triangle ticket punch represent?","Parcels","Passenger","Invalid","The ticket legend uses shapes."],["Pattern recognition","Which route kept the seeds out of the frost?","Lined passenger carriage","Open spur wagon","Greenhouse shuttle","Read the freight order alongside the frost warning."]],
    events: ["Frost is forecast for the open spur","Ander punches the parcel ticket","Mika accepts the seeds"],
    reasoning: ["The conductor repurposed the carriage for a temperature-sensitive parcel.","A passenger vanished from the train after the ticket was checked.","A signal clerk sent the train to the greenhouse."],
    reveal: "The last passenger was a parcel. Ander used a passenger ticket as its waybill with the parcel punch, then filed the waybill at the greenhouse.",
  },
  {
    title: "The Hidden Library", slug: "the-hidden-library", category: 1, artwork: "book", badge: "Living Archive",
    synopsis: "Three medieval books refer to a library missing from every map.",
    scenes: ["Marginal notes send you to a well that has never held water.", "Tile motifs on the well match shelf marks in the hospice.", "A set of anonymous loan slips identifies the keeper of the collection."],
    people: [["Consuelo Reed","Hospice volunteer","Only readers use the west courtyard.","The slip in the gate ledger was mine."],["Galen West","Historian","I found a reference to a dry well.","I never handled the hospice loans."],["Anya Ember","Gardener","There is a shaft below the lilies.","It belongs to the rain pipes."]], culprit: 0,
    clues: [["Banded margin","A spiral marks the direction to the hidden collection."],["Tile legend","Spiral means west, sun means east, wave means south."],["Lilies survey","The garden shaft joins the roof runoff and is too narrow for shelves."],["Shelf mark rubbings","The well motif with four points is used for humanity. Two points denotes botany."],["Shelf index","The missing manuscripts on loan all use the four-point mark."],["Gate ledger","C. Reed signed weekly west courtyard deliveries marked books."],["Loan slips","Each slip is printed on the hospice volunteer roster’s old stationery."],["Reading group catalog","Consuelo lists the lost titles in a protected dry-well room."]],
    challenges: [["Symbol matching","Which direction does the spiral indicate?","West","East","South","Translate it with the tile legend."],["Pattern recognition","Which motif marks the missing shelf grouping?","Four points","Two points","No points","Compare the manuscripts with the rubbings."]],
    events: ["The tile index is written into the margins","The hospice begins weekly deliveries","The reading group catalogs the collection"],
    reasoning: ["The volunteer registered real loans in a west-courtyard reading room.","The gardener built a room below a working rain shaft.","The historian invented all references to bolster a theory."],
    reveal: "Consuelo moved the manuscripts to a dry reading room to prevent loss. The directions, loan index and gate ledger all converge on the west courtyard.",
  },
  {
    title: "The Clockmaker's Secret", slug: "the-clockmakers-secret", category: 1, artwork: "clock", badge: "Borrowed Time",
    synopsis: "Four antique clocks are set to the wrong hour in precisely the same way.",
    scenes: ["The shop has gone quiet. Four clock faces stop at four angles.", "Pattern notes translate positions into rooms where workshop pieces were stored.", "A letter and invoice reveal why the clockmaker left a trail."],
    people: [["Kell Dunn","Apprentice","The stopped hands are intentional.","A four-entry pattern leads to a cabinet."],["Rin Noor","Auctioneer","I never opened a clock.","I listed complete and incomplete pieces separately."],["Tess Dunn","Clockmaker","I marked the inventory in the apprentice book.","I meant for the gauges to stay together."]], culprit: 2,
    clues: [["Clock face notes","The first three stopping angles are 15°, 30° and 45°. The ink diagram labels equal steps."],["Pencil protractor","The washer-size chart is unrelated. Angle intervals use multiples of 15."],["Auction listing","The four stopped clocks are incomplete but have no missing springs."],["Workshop compass","At 60°, the station symbol points to the small cabinet. At 75° it points to the storeroom."],["Mapping sketch","The fourth stop points at 60° using the same zero orientation as the workshop compass."],["Gauge invoice","Tess marked all measuring gauges as nonauction items."],["Apprentice letter","Tess writes that the gauges should go to the workshop school."],["Cabinet receipt","The school signed for one boxed set of gauges collected from the small cabinet."]],
    challenges: [["Number sequence","Which angle completes the stopped-hand pattern?","60°","75°","90°","Each stop is 15° beyond the last."],["Geometric rotation","Where does the marked final bearing point?","Small cabinet","Storeroom","Display window","Orient the mapping sketch and compass to the same zero."]],
    events: ["The gauges are excluded from auction","Tess marks four clock faces","The school collects the gauges"],
    reasoning: ["Tess left a recoverable route so a school would receive the gauges.","An auctioneer used the clocks as an incorrect inventory code.","The apprentice changed clock hands to inflate auction prices."],
    reveal: "Tess was retiring the shop and wanted the precision tools used by new students. The fourth angle names the small cabinet, and the signed school receipt confirms the transfer.",
  },
  {
    title: "Secrets Beneath Cairo", slug: "secrets-beneath-cairo", category: 1, artwork: "sun", badge: "The Lower Register",
    synopsis: "A fictional survey beneath an abandoned observatory finds two inscriptions with opposing directions.",
    scenes: ["A plaster cast records an impossible sunset underground.", "The survey legend distinguishes recent work marks from old maker notes.", "An overlooked shaft log reveals who preserved the earlier record."],
    people: [["Layla Mourad","Surveyor","The painted arrows were surface marks.","The cast is the only record of the lower face."],["Adi Rami","Conservator","I traced the lower face to keep a record.","We closed the damaged gallery at noon."],["Sol Ilyas","Photographer","My camera faced sunset during the exterior shots.","The tripod never went underground."]], culprit: 1,
    clues: [["Cast legend","The crescent in this fictional script translates to below."],["Casting rubbing","The route starts with a crescent, followed by a lozenge."],["New paint arrows","Blue west arrows were left by the electric survey."],["Maker’s glossary","A lozenge names a water vessel. A triangle names a lamp."],["Lower face quote","The conservator’s notebook records a crescent followed by a lozenge."],["Gallery closure","Adi requested closure after a new crack developed."],["Plaster batch card","Adi collected one batch stamped noon; its impression is on the surviving cast."],["Archive handoff","The cast was deposited by Adi to preserve the lower register before closure."]],
    challenges: [["Symbol matching","How does the old route begin?","Below","Outside","West","Read the crescent in the fictional cast legend."],["Evidence matching","What object does the second sign name?","Water vessel","Lamp","Tripod","Compare the lozenge to the maker’s glossary."]],
    events: ["Adi copies the lower inscription","The damaged gallery closes","The cast enters the public archive"],
    reasoning: ["The conservator documented the old lower face before the gallery closed.","The photographer painted arrows in order to misdirect investigators.","The surveyor invented a west-facing sunset cast."],
    reveal: "Adi preserved the lower register once the gallery was judged unstable. The recent arrows belong to a different survey. The noon batch stamp identifies the genuine cast.",
  },
  {
    title: "The Glass Key", slug: "the-glass-key", category: 1, artwork: "key", badge: "Light Keeper",
    synopsis: "An artifact carved like a key produces letters when the light crosses its edge.",
    scenes: ["The key is too thin to turn a conventional lock. A card shows what happens at sunset.", "A cabinet of slides reveals how the artifact was fitted into an old lesson.", "Determine who set up the current exhibition’s surprise."],
    people: [["Ira Finn","Educator","The lesson uses light and a blank wall.","A recent slide should be in my crate."],["Siva Kerr","Curator","I listed it as a pendant.","It was too fragile to try elsewhere."],["Ames Yu","Donor","I inherited an empty box.","Its silk was always folded."]], culprit: 0,
    clues: [["Projection card","Read a reflection from right to left. The photo label reads PAR."],["Sunset photograph","The three shapes are upside down but the photo label uses the left–right mirror reading."],["Box lining","Silk folds do not mark wear."],["Slide mount legend","RAP is the reversible alphabet projection for Reflection Activity Plate."],["Boxed slides","The only RAP plate in stock was sent to Ira."],["Lesson schedule","Ira's public lesson was called Light Can Write."],["Exit rehearsal note","The educator records placing the plate in the glass frame before opening."],["Setup inventory","The educator's crate has the matching empty RAP slot."]],
    challenges: [["Mirror reflection","Read PAR in the direction on the projection card.","RAP","ARP","PAR","Reverse left and right."],["Letter arrangement","Which plate expands to Reflection Activity Plate?","RAP","PRR","APP","Use the initials and the slide legend."]],
    events: ["The RAP plate is sent to Ira","The light lesson is rehearsed","The projection is discovered at the exhibition"],
    reasoning: ["Ira used a teaching plate to project a message.","A curator tried to fit the glass key into a lock.","The donor engraved a hidden message into the silk."],
    reveal: "Ira used the glass shape to teach reflection. The slide legend, crate inventory and rehearsal note identify the plate and its purpose.",
  },
  {
    title: "Operation Black Cipher", slug: "operation-black-cipher", category: 2, artwork: "radio", badge: "Paper Signal",
    synopsis: "A fictional radio exercise broadcasts an unscheduled word from an officially retired station.",
    scenes: ["A training receiver displays a line of letters.", "A sealed exercise envelope explains why the transmission matters.", "Follow the rehearsal ledger to the author of the message."],
    people: [["Inez Webb","Exercise controller","We ended the scenario before dusk.","Someone asked for a recorded farewell."],["Oren Dial","Retired operator","My retirement practice is on spool fourteen.","The exercise receiver was already in playback mode."],["Niko Cray","Technician","The antenna was disconnected for a bench test.","I checked the cable seals before the shift."]], culprit: 1,
    clues: [["Training key","In this fictional alphabet, D maps to A, V to S, K to H."],["Receiver tape","The display reads DVK."],["Bench check","The external antenna remained disconnected during the exercise."],["Spool index","Spool 14 is FAREWELL and spool 41 is MORNING."],["Mode strip","Switch marks P for playback, S for standby. The scratch indicator matches P."],["Spool record","Oren recorded a farewell message tagged ASH on spool 14."],["Playback checkout","Oren set up spool 14 before handing over the receiver."],["Exercise debrief","The last audible phrase from the retired operator is 'ASH out.'"]],
    challenges: [["Substitution cipher","Decode DVK using the training key.","ASH","OAK","SKY","Read the letters in order and substitute each one."],["Evidence matching","What title belongs to spool 14?","FAREWELL","MORNING","STANDBY","Use the spool index, not the receiver mode."]],
    events: ["Oren records the farewell","The antenna is disconnected for a bench check","The recording plays during the exercise"],
    reasoning: ["A retired operator left a deliberate recording that played on the bench receiver.","The technician received a real broadcast from a new secret station.","The exercise controller forged a weather report from an active station."],
    reveal: "Oren left a labeled recording as a farewell. The receiver was in playback, its antenna disconnected. The spool tape accounts for the entire message.",
  },
  {
    title: "Project Eclipse", slug: "project-eclipse", category: 2, artwork: "orbit", badge: "False Midnight",
    synopsis: "A research facility seems to go dark before an astronomical shadow reaches it.",
    scenes: ["Time charts show two separate darkness events.", "The shutter exercise and telescope display were run on different clocks.", "Recover who chose to put the mistaken result in circulation."],
    people: [["Cass Lorne","Astronomer","The shadow arrives at twenty-one twelve.","The weather station uses standard time."],["Mina Els","Publicist","The bulletin needed a photograph before print close.","I chose a rehearsal still."],["Teo Shah","Stage technician","I ran the room shutter at twenty fifty-eight.","The label says rehearsal if the crop leaves it visible."]], culprit: 1,
    clues: [["Observatory chart","The live shadow arrives at 21:12 standard time."],["Press photograph","The embedded time reads 20:58, before the shadow."],["Weather strip","The rooftop light sensor stays bright until 21:12."],["Crop instruction","Crop B removes the lower REHEARSAL strip. Crop A retains it."],["Press layout","The printer’s reference includes crop B."],["Delivery record","Mina supplied crop B ten minutes before press close."],["Technician’s log","The shutter darkened the room for a rehearsed camera still at 20:58."],["Uncropped negative","The left edge is a studio window frame and the bottom reads REHEARSAL."]],
    challenges: [["Contradictory statements","Which record conflicts with a real 20:58 shadow?","Rooftop light sensor","Press photograph","Press delivery","Look for an independent outdoor measurement."],["Document comparison","Which crop hides the rehearsal label?","Crop B","Crop A","Both crops","Compare the layout against the crop instruction."]],
    events: ["The shutter rehearsal darkens the room","The cropped photograph reaches the printer","The real shadow arrives"],
    reasoning: ["The publicist circulated a cropped rehearsal image as though it depicted the real event.","The telescope altered the astronomical shadow.","The weather station used the rehearsal shutter to simulate all outdoor readings."],
    reveal: "Mina issued a time-sensitive rehearsal still with its rehearsal strip removed. The uncropped negative and the independent sensor distinguish the two events.",
  },
  {
    title: "The Unknown Caller", slug: "the-unknown-caller", category: 2, artwork: "phone", badge: "After the Tone",
    synopsis: "A message reaches a detective’s desk every night with a different pattern of bells.",
    scenes: ["The third voicemail contains two high bells and a low bell.", "A prop ledger ties the calls to an old community radio play.", "The blue envelope identifies the person who restarted the rehearsal."],
    people: [["Vera Flint","Producer","We silenced the live switchboard.","The bell still exists in our sound library."],["Ron Vale","Actor","I voiced the detective on the original reels.","My character never called their own desk."],["Bina Desai","Sound archivist","I prepared a listening exercise.","Only one envelope in the practice tray is blue."]], culprit: 2,
    clues: [["Voicemail transcript","Tone sequence: high, high, low. The announcement says 'From the practice desk.'"],["Tone key","High-high-low is blue. Low-high-high is red; high-low-high is green."],["Switchboard notice","The live lines have been disconnected all week."],["Envelope registry","Blue is practice tape B9, red is A1 and green is C4."],["Tape log","B9 is released only to the sound archivist Bina."],["Practice plan","Bina scheduled three calls to test exact timing and a final chase to the envelope."],["Letter announcement","The exercise manager says the answer is signed inside the practice letter."],["Practice letter","Bina signs: 'Thanks for hearing one of the lost studio sounds.'"]],
    challenges: [["Audio pattern","Which color matches high, high, low?","Blue","Red","Green","The transcript supplies the same ordering as the tones."],["Evidence matching","Which tape belongs to the blue envelope?","B9","A1","C4","Read the envelope registry."]],
    events: ["Bina takes out practice tape B9","The timed calls reach the desk","The investigator opens the practice letter"],
    reasoning: ["Bina scheduled an archival listening exercise using a saved tape.","The actor called from a live switchboard line.","The producer moved the original studio to a secret location."],
    reveal: "Bina used the blue tape to stage three practice calls. The live switchboard was never needed, and her letter matches the tape custody record.",
  },
  {
    title: "The Identity Puzzle", slug: "the-identity-puzzle", category: 2, artwork: "mask", badge: "Name Behind the Ink",
    synopsis: "Three invitation names belong to two couriers and an author who never signs a real name.",
    scenes: ["An invitation uses a drawing where a name should be.", "Place the three alias cards against the documented routes.", "The order of arrival separates a fictional author from the couriers."],
    people: [["Ilyan Grey","Author","I arrange readings under a bird name.","I always arrive after the room is ready."],["Quinn Sar","Courier","I take the northern route to the hall.","The loft is the last delivery."],["Umber Cai","Courier","I carried the flowers.","My delivery used the west gate."]], culprit: 0,
    clues: [["Invitation drawing","A feather next to the reading is labeled F."],["Alias legend","Aster is a flower, Lark is a bird, Rill is water."],["Gate entry","Umber brought flowers through the west gate."],["Route grid","The northern route is signed Rill. The west route is signed Aster."],["Loft receipt","Quinn signed for the north route."],["Hall microphone check","Ilyan entered after both couriers and used the reserved Lark introduction."],["Contract for a reading","Only the author adopts the featured alias, Lark."],["Signed reading copy","A page signed 'Ilyan, tonight’s Lark' was donated to the hall."]],
    challenges: [["Pattern recognition","Which alias belongs to the feather invitation?","Lark","Aster","Rill","Match the picture to the bird name."],["Logic grid","Who is the courier signed Rill?","Quinn Sar","Umber Cai","Ilyan Grey","Rill travels north; find the northern receipt."]],
    events: ["Umber brings the flowers","Quinn signs the northern receipt","Ilyan checks the microphone"],
    reasoning: ["The two delivery aliases leave Lark for the author who entered last.","Lark carried flowers through the west gate.","All three aliases describe one courier making three deliveries."],
    reveal: "Ilyan is Lark. The routes rule out the couriers and the microphone check and signed copy establish who used the remaining alias.",
  },
  {
    title: "The Forgotten Mansion", slug: "the-forgotten-mansion", category: 3, artwork: "mansion", badge: "House Listener",
    synopsis: "A boarded mansion regularly answers the neighboring school’s evening bell.",
    scenes: ["A series of chimes sounds through an empty staircase.","The grounds plans treat the wall as part of an instrument.","Locate the person who reassembled the instrument and why."],
    people: [["Marta Lace","Caretaker","I opened the eastern shutters for the school concert.","The window catches reflected bell tones."],["Remy Wick","Piano tuner","I replaced the suspended strings according to the plans.","The house and school once performed together."],["Clio March","Neighbor","I hear three falling notes.","The wind makes a different rattle."]], culprit: 1,
    clues: [["Listening transcript","School tones are high, middle, low immediately before three weaker repeats."],["School program","Prelude = high, middle, low. Finale = low, middle, high."],["Weather log","The repeats occurred in still air."],["Stairwell design","Three sympathetic strings lie behind grille R."],["Acoustic diagram","The east-facing grille receives the school bell sound through the open shutters."],["String delivery","Remy signed for a matching three-string set."],["Tuning annotation","Remy recorded the exact Prelude rhythms returned by the grille during a sound check."],["School letter","Students requested that Remy restore their joint concert’s historic echo."]],
    challenges: [["Audio pattern","Which school piece precedes the echo?","Prelude","Finale","Neither piece","Use the written tone contours."],["Coordinate matching","Which grille covers the sympathetic strings?","Grille R","Grille P","Grille T","Find the callout in the stairwell design."]],
    events: ["Remy receives replacement strings","The caretaker opens the east shutters","The school plays the Prelude"],
    reasoning: ["Restored strings resonated with the school bell through the open shutters.","The neighbor played a piano recording under the staircase.","Wind blew through the attic and supplied the exact concert rhythm."],
    reveal: "Remy restored a historic sympathetic chime in the mansion. The bell reached the strings through an open east grille, as the concert sound check demonstrates.",
  },
  {
    title: "The Phantom Train", slug: "the-phantom-train", category: 3, artwork: "train", badge: "Light at the Platform",
    synopsis: "Station windows show a train that cannot be seen from the platform.",
    scenes: ["Two warm squares glide across the waiting room glass.","A viewing sketch locates the source away from the rails.","Find why an obsolete station model was running after dark."],
    people: [["Jos Bell","Signal clerk","No track sensors fired.","The siding really was empty."],["Ada Rune","Model maker","The council commissioned a view through the ages.","I ran an engine around the old station at dusk."],["Lenna Stout","Journalist","The windows were all I could see.","No one saw the engine while standing outdoors."]], culprit: 1,
    clues: [["Window photograph","The locomotive’s painted number 29 appears as mirrored 92 in the glass."],["Model catalog","Model 29 has twin square lamps. Model 51 has a single round lamp."],["Track monitor","The rail sensors read clear throughout the sightings."],["Sightline plan","The waiting room glass reflects the model show across the street at dusk."],["Public display sketch","Two warm lamps are drawn on the running model."],["Council order","Ada was commissioned to run model 29 on a hidden rehearsal loop after sunset."],["Model motor register","Ada logged three evenings of rehearsal with no audience."],["Street video","A synchronized frame shows model 29 passing the reflected sightline."]],
    challenges: [["Mirror reflection","Which locomotive number produces the reversed digits 92?","29","51","92","Read the digits in the opposite order."],["Geometric rotation","What is across the correct reflected sightline?","Model show","Disused siding","Signal office","Follow the museum leg of the drawn sightline."]],
    events: ["Ada receives the council order","The model crosses the viewing angle","The journalist records the reflection"],
    reasoning: ["The windows reflected a working scale model during evening rehearsals.","An actual train traversed a track without ever occupying its sensors.","The signal clerk painted lamp shapes across a window."],
    reveal: "Ada rehearsed for the council display across the street. At a narrow angle the glass showed its lights and reversed number, creating a full-size impression.",
  },
  {
    title: "The Seventh Door", slug: "the-seventh-door", category: 3, artwork: "door", badge: "Unnumbered Room",
    synopsis: "A building plans six doors. A visitor remembers counting seven.",
    scenes: ["The corridor map ends at six. A recorded witness repeats a seven-word phrase.","A panel test shows one doorway belongs to an earlier layout.","Identify who used the extra doorway and whose name they preserved."],
    people: [["Fara Dale","Visitor","I remember the last word was cedar.","The doorway smelled of furniture polish."],["Ed Unwin","Facilities manager","All six numbered doors are in use.","The old surface restoration was listed separately."],["Vik Mora","Wood conservator","I conserved the coat room’s old door.","The former caretaker had carved a name there."]], culprit: 2,
    clues: [["Phrase record","The witness says brass, white, lamp, stone, oak, red, cedar."],["Material inventory","Cedar is listed under unnumbered exhibit panels only."],["Corridor map","The current plan numbers six usable rooms."],["Panel legend","Panels with triangle tabs are removable displays; square tabs mark working doors."],["Photograph of extra doorway","The apparent seventh doorway bears a triangular tab."],["Conservation invoice","Vik mounted the old coat room door for display on a corridor wall."],["Original household file","The coat room door was retired in 1968 with its frame intact."],["Label awaiting printing","Vik credited the former caretaker whose name was carved into the cedar."]],
    challenges: [["Memory sequence","Which word closed the witness’s phrase?","Cedar","Oak","Brass","A transcript is available. The material at the end matters."],["Symbol matching","What does the triangular tab indicate?","Exhibit panel","Working door","Fire exit","Read the tab legend."]],
    events: ["The old door is retired","Vik mounts the cedar panel","The witness counts a seventh door"],
    reasoning: ["A mounted historic door preserved the caretaker’s carving while resembling a working entrance.","A facilities manager added an unlisted seventh room.","A visitor miscounted six identical working doors."],
    reveal: "Vik mounted a preserved door in its old frame. It looked like an opening from the corridor but was classified as an exhibit panel.",
  },
  {
    title: "The Secret Orchestra", slug: "the-secret-orchestra", category: 3, artwork: "music", badge: "Hidden Coda",
    synopsis: "A string ensemble hides a dedication in a score with three missing pages.",
    scenes: ["The manuscript's margin lists pitches as colors.","Compare the torn page numbers with the rehearsal call sheet.","The sound of the final coda explains who withdrew the pages."],
    people: [["Emli North","Violist","We rehearsed an extra coda offstage.","The page numbers followed the concert order."],["Hale Ren","Librarian","I withdrew the tribute pages at the conductor’s direction.","The dedication was a surprise for Emli."],["Rho Miles","Copyist","I left three perforations per tear-out page.","The translation legend is beside the first movement."]], culprit: 1,
    clues: [["Margin legend","Blue marks A, red marks C, gold marks E."],["Torn margin","Blue, red, gold are visible beside the score break."],["Program","A–C–E is the motif attached to a dedication."],["Call sheet","Pages 19–21 form the coda. 16–18 are a transition."],["Perforated edge","The gap follows page 18 and is before intact page 22."],["Library withdrawal","Hale took three consecutive pages from the public copy on concert day."],["Conductor’s order","The librarian was asked to withhold the dedication until the final performance."],["Coda envelope","Copies 19, 20 and 21 are labeled 'For Emli' and signed by Hale."]],
    challenges: [["Color sequence","What pitches do the visible colors encode?","A–C–E","C–E–A","E–A–C","Translate blue, red and gold in order."],["Number sequence","Which page span fills the gap?","19–21","16–18","20–22","The neighboring pages are 18 and 22."]],
    events: ["The coda is copied","Hale withdraws the dedication pages","The orchestra performs the coda"],
    reasoning: ["The librarian held back three pages to preserve a surprise dedication.","The copyist lost pages in transit.","The violist removed the transition rather than the coda."],
    reveal: "Hale withheld the coda from the public copy at the conductor’s request. The three perforated pages, motif and signed envelope establish the dedication and custody.",
  },
  {
    title: "Echoes of Tomorrow", slug: "echoes-of-tomorrow", category: 4, artwork: "wave", badge: "Clock of Origin",
    synopsis: "A message from tomorrow reaches an empty weather observatory.",
    scenes: ["The receiver timestamp appears one day ahead.","Compare the simulation header with the observatory’s daily testing log.","Track the recording back to the person who sent a message into a fictional forecast model."],
    people: [["Aris Tal","Forecaster","The live station records today.","The simulated day rolls over at each test."],["Nuri Bell","Model engineer","I left a greeting attached to the demo clock.","It was recorded in the office."],["Rowan Yu","Watch officer","The observed wind was northerly.","The simulated one was southerly."]], culprit: 1,
    clues: [["Message header","SIM=1; display date June 5; send date June 4."],["Header guide","SIM=1 uses the model calendar and SIM=0 uses live time."],["Office tape","The speaker announces a rehearsal on June 4."],["Forecast archive","Preset SUN uses southerly winds and preset MOON northerly."],["Model printout","The received simulation was labeled SUN with matching wind."],["Model session log","Nuri initiated the SUN demo after recording a greeting."],["Observation report","Observed north wind conflicts with the south wind message."],["Greeting release","Nuri approved the rehearsal greeting, triggered by June 5 on the model calendar."]],
    challenges: [["Contradictory statements","Which date identifies the actual transmission?","June 4","June 5","June 6","Use the send date, not the display date."],["Pattern recognition","Which preset used a southerly wind?","SUN","MOON","LIVE","Compare the two forecast presets."]],
    events: ["Nuri records a greeting","The model enters its future date","The receiver plays the greeting"],
    reasoning: ["A stored greeting adopted the simulated display date during a demo.","The actual weather changed the receiver clock.","The watch officer contacted the observatory from the next day."],
    reveal: "Nuri attached a prerecorded greeting to a dated scenario. The mismatch in timestamps and winds shows a simulation, and the release log establishes who made it.",
  },
  {
    title: "Station Zero", slug: "station-zero", category: 4, artwork: "station", badge: "Greenhouse Signal",
    synopsis: "An uncrewed orbital station keeps issuing a handwritten request for water.",
    scenes: ["A scheduled packet contains a map and two coordinates.","A station convention encodes the only working greenhouse.","Trace the procedure that kept seedlings alive after the crew departed."],
    people: [["Yuli Moss","Botanist","I built a paper-style handwriting template for crop requests.","The greenhouse had supplies for three more days."],["Cato Ren","Pilot","I flew the final return shuttle.","Everyone on the crew list was on board."],["Riva Sun","Dispatcher","The dispatch grid is letter then number.","The red squares are empty racks."]], culprit: 0,
    clues: [["Request card","The destination shown is column D, row 2."],["Station map","D2 is greenhouse, B2 is docking, D3 is empty racks."],["Crew manifest","All crew members departed on shuttle 14."],["Station color key","Red means empty rack, teal marks a live crop request."],["Packet image","The edge of the request card carries a teal bar."],["Template inventory","Yuli signed for a handwriting template with a teal crop label."],["Delivery status","A station timer dispatched a card when the greenhouse’s water supply reached its threshold."],["Departure checklist","Yuli left the timer enabled for the plants; the card is a scheduled reminder."]],
    challenges: [["Coordinate matching","What occupies D2?","Greenhouse","Docking","Empty racks","Read column D and then row 2."],["Evidence matching","What does the teal request bar indicate?","Live crop request","Empty rack","Docking log","Use the color key with its text labels."]],
    events: ["Yuli sets the crop timer","The crew leaves on shuttle 14","The timer sends the greenhouse request"],
    reasoning: ["The botanist scheduled crop requests before departing.","Someone missed the shuttle and wrote to demand rescue.","The dispatcher misread the coordinates of the dock."],
    reveal: "The station’s living occupants were plants. Yuli prepared the handwritten template and scheduled the request before boarding the return shuttle.",
  },
  {
    title: "The Vanishing Island", slug: "the-vanishing-island", category: 4, artwork: "island", badge: "Chart Reader",
    synopsis: "A mapped island vanishes between two surveys separated by a single tide.",
    scenes: ["The beach camera shows white in the morning and blue by dusk.","Read two dates against a fictional tide table.","An overlooked caption explains why a sandbar appeared as a permanent island."],
    people: [["Avi Keel","Hydrographer","The red outline is mean high water.","I sent the old sandbar position for reference."],["Mara Noll","Map editor","We ran out of italic type.","The sandbar caption lost the phrase 'at ebb.'"],["Perry Dawn","Ferry skipper","I see sand during the lowest tide.","By evening I sail across the same coordinate."]], culprit: 1,
    clues: [["Camera captions","White means exposed sand; blue means submerged."],["Tide table","09:10 has the lowest water. 19:40 has peak water."],["First survey","At 09:10, exposed sand lies inside a dotted outline."],["Second survey","At 19:40 the same longitude shows open water."],["Map convention","A dotted outline is an intermittent feature."],["Original caption","The complete label is 'Ember Sandbar at ebb.'"],["Editor’s proof","Mara approved a recrop with the final three words dropped."],["Published atlas","The label Ember stands alone and a size constraint turned the dotted outline into a solid one."]],
    challenges: [["Map navigation","When was a landing on sand possible?","09:10","19:40","No time","Check the color and tide descriptions."],["Document comparison","What does a dotted outline denote?","Intermittent feature","Permanent island","Safe shipping lane","Use the map convention."]],
    events: ["The hydrographer surveys the exposed sand","Mara approves the shortened atlas caption","The follow-up survey finds open water at peak tide"],
    reasoning: ["Map editing made a tidal sandbar look like a permanent island.","The skipper moved the island while navigating between docks.","The hydrographer drew a sandbar in an entirely different location."],
    reveal: "The two surveys show the same location at different water levels. Mara’s edited caption and solid outline stripped out the warning that Ember only appears at ebb.",
  },
  {
    title: "The Final Archive", slug: "the-final-archive", category: 4, artwork: "archive", badge: "Linked Record",
    synopsis: "The same harmless mark appears on a heist transfer slip, a room inventory and a sealed station packet.",
    scenes: ["The archive requests three independent records. Copies arrive from three earlier investigations.","Distinguish genuine custody notes from an exhibition designer's annotations.","Resolve who built the new finding aid and why its links are genuine."],
    people: [["Sera Crane","Archive indexer","I linked all three display dossiers.","The blue bar belongs to our supplemental index."],["Pol Val","Station clerk","My station packet used teal.","I never handled documents from the museum."],["Nid Rowe","Exhibit designer","My labels use a plain white border.","I laid the pages out in visitor order."]], culprit: 0,
    clues: [["Heist record copy","The lawful transfer record shows the original stamp and a new blue bar added to its copy."],["Hotel record copy","The hotel inventory’s unique reference ends in 307. The copied edge has a blue bar."],["Station record copy","A teal crop mark appears inside the document; the printout’s blue outside bar is a separate annotation."],["Index legend","Blue is cross-reference, white is display label, red is withdrawal."],["Cross-reference card","References 1A, 307 and D2 are grouped under Independent custody."],["Metadata printout","The supplemental index was compiled under Sera’s staff ID."],["Approval letter","Sera requested that three real records remain intact while readers get a cross-referenced copy."],["Archive deposit receipt","The set was filed with all three custodians listed and Sera signing the index sheet."]],
    challenges: [["Pattern recognition","What mark repeats on the copied edges?","Blue bar","Teal crop mark","White border","Compare the outer edges only."],["Evidence matching","What does blue mean in the supplemental index?","Cross-reference","Display label","Withdrawal","Use the index legend."]],
    events: ["The three source records are filed","Sera compiles the supplemental index","The archive deposits the three-copy set"],
    reasoning: ["An archivist cross-referenced three copies to compare how evidence custody was recorded.","A station clerk authored all three original records.","An exhibit designer replaced all real custody notes with white labels."],
    reveal: "Sera linked copies to teach how custody can be proven across settings. The blue bars belong to the index and leave the three originals intact. The reproduced evidence is sufficient even for someone new to the archive.",
  },
  {
    title: "The Lost Expedition", slug: "the-lost-expedition", category: 5, artwork: "mountain", badge: "Track in the Snow",
    synopsis: "A century-old expedition left no summit record, but everything in its camp points uphill.",
    scenes: ["Frozen camp tags show two possible routes.","Decode a landscape survey made just before a storm.","A refuge ledger reveals where the supposedly missing company spent the winter."],
    people: [["Ira Gem","Expedition lead","I called off the summit before the weather closed.","My initials are next to the low pass turnaround."],["Vel Moss","Porter","I flagged the ridge for retreat.","The flags were never summit markers."],["Ada Frost","Cartographer","I drew two possible paths.","The refuge is fed by the valley supply track."]], culprit: 0,
    clues: [["Route tag","A low notched marker points to the valley under the expedition legend."],["Camp flag key","Notch means retreat; pennant means summit push."],["Weather report","The ridge became impassable one hour after the camp was struck."],["Sketch of refuge","The route labeled V joins the valley refuge. R continues to the ridge."],["Turnaround log","Ira signed the retreat order, selecting route V."],["Refuge hearth record","The expedition’s twelve people arrived before dusk."],["Supply invoice","All twelve people drew blankets, provisions and a winter fuel allocation."],["Return letter","Ira wrote that the company abandoned the summit and returned in spring."]],
    challenges: [["Symbol matching","What does the notched marker denote?","Retreat","Summit push","Water source","Use the flag key."],["Map navigation","Which route reaches the refuge?","V","R","Neither route","Follow the valley path on the sketch."]],
    events: ["Ira signs the retreat order","The ridge becomes impassable","Twelve people arrive at the refuge"],
    reasoning: ["The lead evacuated the party to a valley refuge before the ridge closed.","The twelve people reached the summit and never returned.","The porter hid a summit record from the cartographer."],
    reveal: "Ira turned back at the first sign of the storm. The refuge record and twelve supply allocations account for the whole party, and the return letter explains the lack of a summit entry.",
  },
  {
    title: "The Broken Compass", slug: "the-broken-compass", category: 5, artwork: "compass", badge: "True Bearing",
    synopsis: "An explorer’s compass consistently indicates the wrong end of a valley.",
    scenes: ["The dial moves smoothly. A pencil note warns you to check the painted index.","A survey distinguishes the display bearing from the real path.","Find out who chose to leave the altered instrument as a clue."],
    people: [["Mae Rios","Explorer","I painted a calibration mark after turning the display ring.","My records were copied to a safer chest."],["Fenn Asha","Guide","The trail turns thirty degrees before the ford.","The ridge marker can be seen from below."],["Nell Wu","Collector","The compass came with a typed inventory.","The box clasp was open at the auction."]], culprit: 0,
    clues: [["Dial note","The displayed 60° is 30° higher than the corrected bearing."],["Index chart","Subtract 30° on this prop dial to recover a compass bearing."],["Gear image","The pointer and the painted display are separate pieces."],["Valley sketch","At 30° from the landmark is the ford. At 60° is the ridge."],["Route copy","The explorer used the ford and crossed at low water."],["Paint chits","Mae signed for orange pigment used on the index."],["Explorer’s note","The altered display guides readers back to her secondary survey record."],["Chest manifest","The ford cache holds a spare notebook with Mae’s own signature."]],
    challenges: [["Geometric rotation","What is the corrected bearing?","30°","60°","90°","Subtract the display offset."],["Map navigation","Which landmark lies on the corrected bearing?","Ford","Ridge","Auction","Find 30° on the valley sketch."]],
    events: ["Mae adjusts the display index","Mae places a record by the ford","The compass is cataloged at auction"],
    reasoning: ["The explorer created a corrected bearing as a route to a duplicate notebook.","A guide broke the moving needle and hid it in the ridge.","The collector sent the compass through the ford after the auction."],
    reveal: "Mae deliberately altered the painted display while leaving the pointer functional. Correcting the indicated angle takes you to her duplicate notebook.",
  },
  {
    title: "The Map Without North", slug: "the-map-without-north", category: 5, artwork: "map", badge: "Joined Edges",
    synopsis: "Three map fragments share no compass rose. Their ink lines remember a route the legend left out.",
    scenes: ["Three paper fragments lie beside a cabinet of old ink samples.","Join edges by their lines and read the joined key.","The route ends at a preservation cache whose keeper left a receipt."],
    people: [["Dima Clay","Paper conservator","I separated the fragile layers so each would survive.","The order is still visible in the matched edges."],["Ana Wren","Surveyor","I drew the route toward the lower spring.","Our location notes use landmarks only."],["Ola Kess","Custodian","I signed for a folded duplicate.","It was still uncut when I filed it."]], culprit: 0,
    clues: [["Fragment A","Closed left edge, dotted right edge."],["Fragment B","Dotted left edge, curved right edge."],["Fragment C","Curved left edge, closed right edge."],["Joined legend notes","A broken arch means bridge; a hollow circle means spring; a filled circle means tower."],["Route section","The finished right edge shows a hollow circle beside the word lower."],["Conservation report","Dima separated the adhered layers into three pieces and recorded their matching edge marks."],["Map receipt","A complete filed duplicate shows the same route to the lower spring."],["Cache survey","The lower spring holds the oldest handwritten landmark list in a sealed archival box."]],
    challenges: [["Image fragments","Which left-to-right arrangement matches the edge patterns?","A–B–C","C–A–B","B–A–C","Join dots to dots and a curve to a curve."],["Symbol matching","Which landmark does the path name?","Lower spring","Upper bridge","Lower tower","The route ends at a hollow circle."]],
    events: ["Ana draws the intact route","Dima separates damaged layers","The team locates the cache at the spring"],
    reasoning: ["The conservator separated damaged paper without disrupting the recoverable route.","The surveyor erased north to make the map impossible to solve.","The custodian removed a fragment to hide the tower."],
    reveal: "Dima took apart a fragile laminate, documenting every matched edge. The independent duplicate and the survey cache confirm the resulting route.",
  },
  {
    title: "The Missing Professor", slug: "the-missing-professor", category: 0, artwork: "book", badge: "After Office Hours",
    synopsis: "A professor misses her farewell lecture. A kettle is still warm, and the audience can hear her voice through the wall.",
    scenes: ["Professor Seo's lecture should have begun at six. Her coat is on its hook and the kettle is warm, but her office is empty. Through the wall, a voice reads her opening lines.", "In the projection room, a timer and a library delivery receipt suggest two separate destinations. Find out which one the professor chose.", "At the observatory, the caretaker has kept a handwritten visitor book. Compare it with the studio clock to explain the voice."],
    people: [["Iris Seo","Professor of astronomy","I planned a farewell that people could hear from anywhere.","Read the observatory entry. I wanted our graduating students to see the comet."],["Sam Nair","Lecture technician","I was told to leave the projector on before going to the foyer.","The voice track was recorded last Thursday and the timer starts it at six."],["Lev Ames","University porter","I took books to the library at 17:35.","The blue satchel was collected by the professor on the way to the observatory."]], culprit: 0,
    clues: [["Lecture door notice","A paper beside the kettle says Blue satchel, dome, 17:40."],["Campus floor plan","The dome belongs to the observatory. The library and assembly hall are in other buildings."],["Coat and kettle","The heavy coat was left on the peg. A thin folded raincoat is absent from its hook."],["Projector cue sheet","The amber cue triggers prerecorded narration; the blue cue is live."],["Control room photograph","At 18:00, the amber cue is lit and the blue one is dark."],["Signed production note","Iris Seo arranged the recorded opening, then signed out the blue satchel at 17:35."],["Caretaker timestamp","17:40: Iris reached the dome. 18:00: the recording started in the lecture hall."],["Observatory visitor book","Iris Seo signed herself in at 17:40 with a blue satchel and a comet viewing map."]],
    challenges: [["Map navigation","Which building does the word dome indicate?","Observatory","Library","Assembly hall","Follow the name on the campus plan."],["Color sequence","Which cue was active when the voice began?","Amber","Blue","Both","The cue sheet says amber is a recording."]],
    events: ["Iris signs out the satchel at 17:35","Iris enters the observatory at 17:40","The recording begins at 18:00"],
    reasoning: ["The professor set up a recording and left for the observatory before the lecture.","The porter used a live microphone in the library.","The technician moved the lecture to the foyer."],
    reveal: "Iris organized a farewell from the observatory instead of the lectern. Her signed production note explains when the recorded voice started and the visitor book puts her at the dome with a map for the students.",
  },
];

const tutorial: Story = {
  title: "The First Clue", slug: "the-first-clue", category: 0, artwork: "key", badge: "The First Clue",
  synopsis: "A silver club pin was left in a reading room. Follow the sign-out records to its owner.",
  scenes: ["Welcome to the reading room. Open the evidence locker and read the pinned lost-property note.","Ask the members what they were reading. Match the return slip to a shelf.","Place the events in order, then submit your first deduction."],
  people: [["Jules Green","Night librarian","I printed the label before opening.","The symbol key is beside the desk."],["Nia Holt","Visiting reader","I left a silver pin while returning my field guide.","Look for the lowercase n under its clasp."],["Rory Frost","Desk volunteer","I collected a bronze coin.","The blue tray held all personal effects."]], culprit: 1,
  clues: [["Lost-property note","Club pin found 19:20. Place silver objects in tray S."],["Tray chart","S is silver; B is bronze; G is glass."],["Club pin","Silver club pin with a lowercase n engraved below the clasp."],["Book return slip","A reading card marked F was used to return a guide at 19:15."],["Shelf index","F represents field guides, H represents history and P represents periodicals."],["Reader card","Nia checked out a field guide and signed at 19:15 when returning it."],["Desk log","The silver pin was discovered at 19:20 by the shelf."],["Locker message","Nia described the engraving before the pin was shown and gave the field guide call number."]],
  challenges: [["Symbol matching","Which tray is assigned to silver objects?","S","B","G","Look at the tray chart."],["Evidence matching","Which shelf collection uses the letter F?","Field guides","History","Periodicals","Consult the shelf index."]],
  events: ["Jules prepares the lost-property desk","Nia returns the guide","The silver pin is found"],
  reasoning: ["The field guide borrower left a pin with an engraving only she knew.","The volunteer owned every object in the tray.","The librarian printed a false shelf label."],
  reveal: "Nia returned her field guide five minutes before the pin was found by its shelf. Her description of the engraving independently identifies it as hers.",
};

const colors = ["#C9A66B", "#BC896C", "#A897C2", "#928DB7", "#65A4A1", "#A6A66B"];
const kinds: CaseDefinition["evidence"][number]["kind"][] = ["Document", "Photograph", "Object", "Record", "Document", "Correspondence", "Record", "Document"];
const thirdPuzzleNames = ["Timeline reconstruction", "Memory sequence", "Fictional combination", "Timeline reconstruction"] as const;

function createCase(story: Story, index: number): CaseDefinition {
  const free = index === 0;
  const codes = (n: number) => `exhibit-${n + 1}`;
  const puzzleIds = ["first-impression", "cross-reference", "sequence"];
  const chapterIds = ["opening", "second-look", "closing-report"];
  const events = story.events.map((label, number) => ({ id: `event-${number + 1}`, label }));
  const firstPuzzles = story.challenges.map(([type, prompt, answer, alternate, distractor, hint], n): Puzzle => {
    const options = [alternate, distractor, answer];
    const shift = (index + n) % 3;
    return { id: puzzleIds[n], title: n === 0 ? "Read the first clues" : "Compare the records", type, prompt, hint,
      mode: type === puzzleTypes[0] || type === "Letter arrangement" ? "text" : "choice",
      options: [...options.slice(shift), ...options.slice(0, shift)], answer: [answer], evidence: n === 0 ? [codes(0), codes(1)] : [codes(3), codes(4)] };
  });
  const characters: Character[] = story.people.filter((person): person is Person => Boolean(person)).map(([name, role, greeting, response], n) => ({
    id: `witness-${n + 1}`, name, role, bio: `${role} interviewed for ${story.title}.`, greeting,
    choices: [
      { id: "initial-account", label: "Record their initial account", response: greeting },
      { id: "follow-up", label: "Follow up after opening the first record", response, evidence: codes(0) },
    ],
  }));
  const reasonOffset = index % 3;
  const sequenceType = thirdPuzzleNames[index % thirdPuzzleNames.length];
  return {
    slug: story.slug, code: `MV-${String(index).padStart(3, "0")}`, title: story.title,
    category: categories[story.category].slug, synopsis: story.synopsis, opening: story.scenes[0],
    difficulty: free || index % 5 === 0 ? "Beginner" : index % 7 === 0 ? "Expert" : index % 3 === 0 ? "Advanced" : "Intermediate",
    minutes: free ? 5 : index === 1 ? 25 : index === 2 ? 20 : index === 3 ? 22 : 10 + (index % 6) * 3,
    age: 13, accent: colors[story.category], artwork: story.artwork, badge: story.badge, xp: free ? 100 : 200 + (index % 5) * 50,
    tier: free ? "free" : index === 1 || index === 22 ? "cinematic" : index % 3 === 0 ? "advanced" : index % 5 === 0 ? "short" : "standard",
    chapters: story.scenes.map((scene, n) => ({ id: chapterIds[n], title: ["Opening briefing", "A second look", "Closing report"][n],
      scene, free: free || n === 0, puzzle: puzzleIds[n], evidence: n === 0 ? [codes(0), codes(1), codes(2)] : n === 1 ? [codes(3), codes(4), codes(5)] : [codes(6), codes(7)] })),
    evidence: story.clues.map(([title, text], n) => ({ id: codes(n), title, text, kind: kinds[n], requires: n === 7 ? [codes(n - 1)] : [] })),
    characters, timeline: events,
    puzzles: [...firstPuzzles, {
      id: puzzleIds[2], title: "Reconstruct the sequence", type: sequenceType, mode: "order",
      prompt: sequenceType === "Fictional combination" ? "Enter the imaginary combination by placing event cards in the order they occurred." : "Arrange these events from earliest to latest.",
      hint: `Start when this happens: ${events[0].label}.`, options: [events[2].label, events[0].label, events[1].label],
      answer: events.map(item => item.label), evidence: [codes(6), codes(7)],
    }],
    deduction: {
      suspect: characters[story.culprit].id, evidence: [codes(5), codes(7)],
      reasoning: [...story.reasoning.slice(reasonOffset), ...story.reasoning.slice(0, reasonOffset)],
      correctReason: (3 - reasonOffset) % 3, explanation: story.reveal,
    },
  };
}

export const definitions = [tutorial, ...stories].map(createCase).filter(item => item.slug !== "the-map-without-north");
export const publicCases = definitions.map(summarize);
