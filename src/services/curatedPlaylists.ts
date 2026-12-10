import { Track } from '../types/music';

interface RawCuratedSeed {
  title: string;
  artist: string;
  album: string;
  duration: number;
  language: 'hindi' | 'english';
  artwork?: string;
}

const DEFAULT_TRIP_ART_HI =
  'https://c.saavncdn.com/871/Brahmastra-Original-Motion-Picture-Soundtrack-Hindi-2022-20221006155213-500x500.jpg';
const DEFAULT_TRIP_ART_EN =
  'https://c.saavncdn.com/396/The-Highlights-English-2021-20240207045714-500x500.jpg';
const DEFAULT_PARTY_ART_HI =
  'https://c.saavncdn.com/179/World-Music-Day-Best-Of-Bollywood-Hits-Hindi-2026-20260622111029-500x500.jpg';
const DEFAULT_PARTY_ART_EN =
  'https://c.saavncdn.com/647/Hurry-up-We-re-Dreaming-English-2011-500x500.jpg';

const TRIP_HINDI_SEEDS: Array<[string, string, string, number]> = [
  ['Ilahi', 'Arijit Singh, Pritam', 'Yeh Jawaani Hai Deewani', 212],
  ['Safarnama', 'Lucky Ali, A.R. Rahman', 'Tamasha', 251],
  ['Kabira', 'Tochi Raina, Rekha Bhardwaj', 'Yeh Jawaani Hai Deewani', 223],
  ['Sooraj Dooba Hain', 'Arijit Singh, Aditi Singh Sharma', 'Roy', 264],
  ['Patakha Guddi', 'Nooran Sisters, A.R. Rahman', 'Highway', 284],
  ['Khaabon Ke Parinday', 'Mohit Chauhan, Alyssa Mendonsa', 'Zindagi Na Milegi Dobara', 253],
  ['Dil Chahta Hai', 'Shankar Mahadevan', 'Dil Chahta Hai', 312],
  ['Senorita', 'Farhan Akhtar, Hrithik Roshan', 'Zindagi Na Milegi Dobara', 230],
  ['Hairat', 'Lucky Ali', 'Anjaana Anjaani', 240],
  ['Phir Se Ud Chala', 'Mohit Chauhan', 'Rockstar', 270],
  ['Yun Hi Chala Chal', 'Udit Narayan, Hariharan', 'Swades', 447],
  ['Zinda', 'Siddharth Mahadevan', 'Bhaag Milkha Bhaag', 212],
  ['Aao Milo Chalo', 'Shaan, Ustad Sultan Khan', 'Jab We Met', 328],
  ['Love You Zindagi', 'Jasleen Royal, Amit Trivedi', 'Dear Zindagi', 232],
  ['Hawayein', 'Arijit Singh, Pritam', 'Jab Harry Met Sejal', 289],
  ['Chale Chalo', 'A.R. Rahman, Srinivas', 'Lagaan', 400],
  ['Journey Song', 'Anupam Roy, Shreya Ghoshal', 'Piku', 252],
  ['Matargashti', 'Mohit Chauhan', 'Tamasha', 328],
  ['Tanha Dil', 'Shaan', 'Tanha Dil', 292],
  ['O Sanam', 'Lucky Ali', 'Sunoh', 228],
  ['Sham', 'Amit Trivedi, Nikhil D Souza', 'Aisha', 280],
  ['Ik Junoon (Paint It Red)', 'Vishal Dadlani, Shankar-Ehsaan-Loy', 'Zindagi Na Milegi Dobara', 300],
  ['Subhanallah', 'Sreerama Chandra, Shilpa Rao', 'Yeh Jawaani Hai Deewani', 249],
  ['Sajde', 'Arijit Singh, Nihira Joshi', 'Kill Dil', 324],
  ['Musafir', 'Atif Aslam', 'Sweetiee Weds NRI', 241],
  ['Banjaran', 'Papon', 'Highway', 218],
  ['Raanjhanaa', 'A.R. Rahman, Shiraz Uppal', 'Raanjhanaa', 256],
  ['Nadaan Parindey', 'A.R. Rahman, Mohit Chauhan', 'Rockstar', 384],
  ['Kahin To Hogi Woh', 'Rashid Ali, Vasundhara Das', 'Jaane Tu Ya Jaane Na', 304],
  ['Uff Teri Adaa', 'Shankar Mahadevan, Alyssa Mendonsa', 'Karthik Calling Karthik', 306],
  ['Hey Ya', 'Clinton Cerejo, Loy Mendonsa', 'Karthik Calling Karthik', 256],
  ['Mitwa', 'Shafqat Amanat Ali', 'Kabhi Alvida Naa Kehna', 383],
  ['Aashayein', 'KK, Salim Merchant', 'Iqbal', 259],
  ['Kya Mujhe Pyaar Hai', 'KK', 'Woh Lamhe', 265],
  ['Humraah', 'Sachet Tandon', 'Malang', 299],
  ['Chal Ghar Chalen', 'Arijit Singh', 'Malang', 340],
  ['Khulke Jeene Ka', 'Arijit Singh, Shashaa Tirupati', 'Dil Bechara', 247],
  ['Ghungroo', 'Arijit Singh, Shilpa Rao', 'War', 302],
  ['Kesariya', 'Arijit Singh, Pritam', 'Brahmāstra', 268],
  ['Apna Bana Le', 'Arijit Singh, Sachin-Jigar', 'Bhediya', 261],
  ['Tere Vaaste', 'Varun Jain, Sachin-Jigar', 'Zara Hatke Zara Bachke', 189],
  ['Phir Aur Kya Chahiye', 'Arijit Singh, Sachin-Jigar', 'Zara Hatke Zara Bachke', 266],
  ['Heeriye', 'Jasleen Royal, Arijit Singh', 'Heeriye', 194],
  ['Ve Kamleya', 'Arijit Singh, Shreya Ghoshal', 'Rocky Aur Rani Kii Prem Kahaani', 247],
  ['O Maahi', 'Arijit Singh, Pritam', 'Dunki', 233],
  ['Sajni', 'Arijit Singh, Ram Sampath', 'Laapataa Ladies', 170],
  ['Namo Namo', 'Amit Trivedi', 'Kedarnath', 322],
  ['Qaafirana', 'Arijit Singh, Nikhita Gandhi', 'Kedarnath', 341],
  ['Shayad', 'Arijit Singh, Pritam', 'Love Aaj Kal', 247],
  ['Sooraj Ki Baahon Mein', 'Dominique Cerejo, Clinton Cerejo', 'Zindagi Na Milegi Dobara', 205],
];

const TRIP_ENGLISH_SEEDS: Array<[string, string, string, number]> = [
  ['Life Is a Highway', 'Rascal Flatts', 'Cars', 276],
  ['Take Me Home, Country Roads', 'John Denver', 'Poems, Prayers & Promises', 190],
  ['Hotel California', 'Eagles', 'Hotel California', 391],
  ['Riptide', 'Vance Joy', 'Dream Your Life Away', 204],
  ['Blinding Lights', 'The Weeknd', 'After Hours', 200],
  ['Midnight City', 'M83', "Hurry Up, We're Dreaming", 244],
  ['Send Me on My Way', 'Rusted Root', 'When I Woke', 263],
  ['I Lived', 'OneRepublic', 'Native', 235],
  ['Counting Stars', 'OneRepublic', 'Native', 257],
  ['Wake Me Up', 'Avicii', 'True', 247],
  ['The Nights', 'Avicii', 'The Days / Nights', 176],
  ['Fast Car', 'Tracy Chapman', 'Tracy Chapman', 296],
  ['Dreams', 'Fleetwood Mac', 'Rumours', 257],
  ['Go Your Own Way', 'Fleetwood Mac', 'Rumours', 218],
  ['Sweet Home Alabama', 'Lynyrd Skynyrd', 'Second Helping', 283],
  ['Mr. Brightside', 'The Killers', 'Hot Fuss', 222],
  ['On Top of the World', 'Imagine Dragons', 'Night Visions', 192],
  ['Viva La Vida', 'Coldplay', 'Viva La Vida', 242],
  ['A Sky Full of Stars', 'Coldplay', 'Ghost Stories', 268],
  ['Adventure of a Lifetime', 'Coldplay', 'A Head Full of Dreams', 263],
  ['Heat Waves', 'Glass Animals', 'Dreamland', 238],
  ['As It Was', 'Harry Styles', "Harry's House", 167],
  ['Sunflower', 'Post Malone, Swae Lee', 'Spider-Verse', 158],
  ['Circles', 'Post Malone', "Hollywood's Bleeding", 215],
  ['Castle on the Hill', 'Ed Sheeran', 'Divide', 261],
  ['Galway Girl', 'Ed Sheeran', 'Divide', 170],
  ['Pompeii', 'Bastille', 'Bad Blood', 214],
  ['Safe and Sound', 'Capital Cities', 'In a Tidal Wave of Mystery', 193],
  ['Electric Feel', 'MGMT', 'Oracular Spectacular', 229],
  ['Kids', 'MGMT', 'Oracular Spectacular', 302],
  ['Shut Up and Dance', 'WALK THE MOON', 'Talking Is Hard', 199],
  ['Dog Days Are Over', 'Florence + The Machine', 'Lungs', 252],
  ['Ho Hey', 'The Lumineers', 'The Lumineers', 163],
  ['Ophelia', 'The Lumineers', 'Cleopatra', 160],
  ['I Gotta Feeling', 'Black Eyed Peas', 'The E.N.D.', 289],
  ['Better Together', 'Jack Johnson', 'In Between Dreams', 207],
  ['Banana Pancakes', 'Jack Johnson', 'In Between Dreams', 192],
  ['Born to Be Wild', 'Steppenwolf', 'Steppenwolf', 210],
  ['Africa', 'TOTO', 'Toto IV', 295],
  ['Come and Get Your Love', 'Redbone', 'Wovoka', 210],
  ['Mr. Blue Sky', 'Electric Light Orchestra', 'Out of the Blue', 303],
  ['September', 'Earth, Wind & Fire', 'The Best of Earth, Wind & Fire', 215],
  ['Here Comes the Sun', 'The Beatles', 'Abbey Road', 185],
  ['Starboy', 'The Weeknd, Daft Punk', 'Starboy', 230],
  ['Save Your Tears', 'The Weeknd', 'After Hours', 215],
  ['Levitating', 'Dua Lipa', 'Future Nostalgia', 203],
  ['Runaway', 'AURORA', 'All My Demons Greeting Me', 248],
  ['Mountain Sound', 'Of Monsters and Men', 'My Head Is an Animal', 215],
  ['Dirty Paws', 'Of Monsters and Men', 'My Head Is an Animal', 278],
  ['Free Fallin', 'Tom Petty', 'Full Moon Fever', 256],
];

const PARTY_HINDI_SEEDS: Array<[string, string, string, number]> = [
  ['Badtameez Dil', 'Benny Dayal, Shefali Alvares', 'Yeh Jawaani Hai Deewani', 252],
  ['Kala Chashma', 'Amar Arshi, Badshah, Neha Kakkar', 'Baar Baar Dekho', 187],
  ['Kar Gayi Chull', 'Badshah, Fazilpuria, Neha Kakkar', 'Kapoor & Sons', 187],
  ['London Thumakda', 'Labh Janjua, Sonu Kakkar, Neha Kakkar', 'Queen', 230],
  ['Gallan Goodiyaan', 'Yashita Sharma, Manish Kumar Tipu', 'Dil Dhadakne Do', 296],
  ['Nashe Si Chadh Gayi', 'Arijit Singh, Caralisa Monteiro', 'Befikre', 237],
  ['Aankh Marey', 'Neha Kakkar, Mika Singh, Kumar Sanu', 'Simmba', 212],
  ['Bom Diggy Diggy', 'Zack Knight, Jasmin Walia', 'Sonu Ke Titu Ki Sweety', 238],
  ['Dilbar', 'Neha Kakkar, Dhvani Bhanushali', 'Satyameva Jayate', 184],
  ['Garmi', 'Badshah, Neha Kakkar', 'Street Dancer 3D', 182],
  ['Muqabla', 'Yash Narvekar, Parampara Thakur', 'Street Dancer 3D', 176],
  ['Lungi Dance', 'Yo Yo Honey Singh', 'Chennai Express', 275],
  ['Blue Eyes', 'Yo Yo Honey Singh', 'Blue Eyes', 221],
  ['Desi Kalakaar', 'Yo Yo Honey Singh', 'Desi Kalakaar', 257],
  ['Brown Rang', 'Yo Yo Honey Singh', 'International Villager', 179],
  ['Saturday Saturday', 'Indeep Bakshi, Badshah', 'Humpty Sharma Ki Dulhania', 210],
  ['Abhi Toh Party Shuru Hui Hai', 'Badshah, Aastha Gill', 'Khoobsurat', 179],
  ['DJ Waley Babu', 'Badshah, Aastha Gill', 'DJ Waley Babu', 168],
  ['Mercy', 'Badshah', 'ONE', 162],
  ['Paagal', 'Badshah', 'Paagal', 169],
  ['Jugnu', 'Badshah, Nikhita Gandhi', 'Jugnu', 230],
  ['Proper Patola', 'Diljit Dosanjh, Badshah', 'Namaste England', 178],
  ['Born to Shine', 'Diljit Dosanjh', 'G.O.A.T.', 213],
  ['Lover', 'Diljit Dosanjh', 'MoonChild Era', 190],
  ['Do You Know', 'Diljit Dosanjh', 'Do You Know', 219],
  ['Naah', 'Harrdy Sandhu', 'Naah', 191],
  ['Bijlee Bijlee', 'Harrdy Sandhu', 'Bijlee Bijlee', 168],
  ['Kya Baat Ay', 'Harrdy Sandhu', 'Kya Baat Ay', 182],
  ['High Rated Gabru', 'Guru Randhawa', 'High Rated Gabru', 214],
  ['Lahore', 'Guru Randhawa', 'Lahore', 197],
  ['Suit Suit', 'Guru Randhawa, Arjun', 'Hindi Medium', 190],
  ['Morni Banke', 'Guru Randhawa, Neha Kakkar', 'Badhaai Ho', 198],
  ['Saki Saki', 'Neha Kakkar, Tulsi Kumar', 'Batla House', 191],
  ['Chogada', 'Darshan Raval, Asees Kaur', 'Loveyatri', 249],
  ['Kamariya', 'Aastha Gill, Sachin-Jigar', 'Stree', 188],
  ['Milegi Milegi', 'Mika Singh, Sachin-Jigar', 'Stree', 159],
  ['Aaj Ki Raat', 'Madhubanti Bagchi, Divya Kumar', 'Stree 2', 228],
  ['Tauba Tauba', 'Karan Aujla', 'Bad Newz', 207],
  ['Softly', 'Karan Aujla', 'Making Memories', 155],
  ['Husn', 'Anuv Jain', 'Husn', 217],
  ['Chaleya', 'Anirudh Ravichander, Arijit Singh', 'Jawan', 200],
  ['Jhoome Jo Pathaan', 'Arijit Singh, Sukriti Kakar', 'Pathaan', 208],
  ['Besharam Rang', 'Shilpa Rao, Caralisa Monteiro', 'Pathaan', 258],
  ['Tamma Tamma Again', 'Bappi Lahiri, Anuradha Paudwal, Badshah', 'Badrinath Ki Dulhania', 199],
  ['Let Us Nacho', 'Badshah, Benny Dayal', 'Kapoor & Sons', 214],
  ['Nachde Ne Saare', 'Jasleen Royal, Harshdeep Kaur', 'Baar Baar Dekho', 194],
  ['Balam Pichkari', 'Vishal Dadlani, Shalmali Kholgade', 'Yeh Jawaani Hai Deewani', 289],
  ['Dilliwaali Girlfriend', 'Arijit Singh, Sunidhi Chauhan', 'Yeh Jawaani Hai Deewani', 260],
  ['Hookah Bar', 'Himesh Reshammiya, Vineet Singh', 'Khiladi 786', 253],
  ['Subha Hone Na De', 'Mika Singh, Shefali Alvares', 'Desi Boyz', 288],
];

const PARTY_ENGLISH_SEEDS: Array<[string, string, string, number]> = [
  ['Uptown Funk', 'Mark Ronson, Bruno Mars', 'Uptown Special', 270],
  ['One More Time', 'Daft Punk', 'Discovery', 320],
  ['Get Lucky', 'Daft Punk, Pharrell Williams', 'Random Access Memories', 248],
  ['Titanium', 'David Guetta, Sia', 'Nothing but the Beat', 245],
  ['Levels', 'Avicii', 'Levels', 199],
  ['Don’t You Worry Child', 'Swedish House Mafia', 'Until Now', 212],
  ['We Found Love', 'Rihanna, Calvin Harris', 'Talk That Talk', 215],
  ['Summer', 'Calvin Harris', 'Motion', 222],
  ['Feel So Close', 'Calvin Harris', '18 Months', 206],
  ['One Kiss', 'Calvin Harris, Dua Lipa', 'One Kiss', 214],
  ['Don’t Start Now', 'Dua Lipa', 'Future Nostalgia', 183],
  ['Physical', 'Dua Lipa', 'Future Nostalgia', 193],
  ['Houdini', 'Dua Lipa', 'Radical Optimism', 185],
  ['Party Rock Anthem', 'LMFAO', 'Sorry for Party Rocking', 262],
  ['Sexy and I Know It', 'LMFAO', 'Sorry for Party Rocking', 199],
  ['Timber', 'Pitbull, Kesha', 'Meltdown', 204],
  ['Give Me Everything', 'Pitbull, Ne-Yo', 'Planet Pit', 252],
  ['Turn Down for What', 'DJ Snake, Lil Jon', 'Turn Down for What', 213],
  ['Lean On', 'Major Lazer, DJ Snake, MØ', 'Peace Is the Mission', 176],
  ['Taki Taki', 'DJ Snake, Selena Gomez', 'Carte Blanche', 212],
  ['Despacito', 'Luis Fonsi, Daddy Yankee', 'Vida', 228],
  ['Danza Kuduro', 'Don Omar, Lucenzo', 'Meet the Orphans', 198],
  ['Shape of You', 'Ed Sheeran', 'Divide', 233],
  ['Cheap Thrills', 'Sia, Sean Paul', 'This Is Acting', 224],
  ['Closer', 'The Chainsmokers, Halsey', 'Collage', 244],
  ['Something Just Like This', 'The Chainsmokers, Coldplay', 'Memories', 247],
  ['Roses', 'SAINt JHN, Imanbek Remix', 'While the World Was Burning', 176],
  ['Goosebumps (HVME Remix)', 'Travis Scott, HVME', 'Goosebumps', 162],
  ['The Business', 'Tiësto', 'Drive', 164],
  ['10:35', 'Tiësto, Tate McRae', 'Drive', 172],
  ['I’m Good (Blue)', 'David Guetta, Bebe Rexha', 'I’m Good', 175],
  ['Pepas', 'Farruko', 'La 167', 287],
  ['Mi Gente', 'J Balvin, Willy William', 'Vibras', 189],
  ['Yeah!', 'Usher, Lil Jon, Ludacris', 'Confessions', 250],
  ['Low', 'Flo Rida, T-Pain', 'Mail on Sunday', 231],
  ['Club Can’t Handle Me', 'Flo Rida, David Guetta', 'Only One Flo', 235],
  ['Dynamite', 'Taio Cruz', 'Rokstarr', 202],
  ['Can’t Hold Us', 'Macklemore & Ryan Lewis', 'The Heist', 258],
  ['24K Magic', 'Bruno Mars', '24K Magic', 226],
  ['Can’t Stop the Feeling!', 'Justin Timberlake', 'Trolls', 236],
  ['Blinding Lights', 'The Weeknd', 'After Hours', 204],
  ['Starboy', 'The Weeknd', 'Starboy', 230],
  ['I Feel It Coming', 'The Weeknd, Daft Punk', 'Starboy', 269],
  ['Industry Baby', 'Lil Nas X, Jack Harlow', 'Montero', 212],
  ['Unholy', 'Sam Smith, Kim Petras', 'Gloria', 156],
  ['Flowers', 'Miley Cyrus', 'Endless Summer Vacation', 200],
  ['Dance Monkey', 'Tones and I', 'The Kids Are Coming', 209],
  ['Gimme! Gimme! Gimme!', 'ABBA', 'Voulez-Vous', 292],
  ['Wake Me Up Before You Go-Go', 'Wham!', 'Make It Big', 231],
  ['Billie Jean', 'Michael Jackson', 'Thriller', 294],
];

function buildCuratedTracks(
  prefix: string,
  genreLabel: string,
  seeds: Array<[string, string, string, number]>,
  language: 'hindi' | 'english',
  defaultArtwork: string
): Track[] {
  return seeds.map(([title, artist, album, duration], idx) => ({
    id: `${prefix}_${language}_${idx + 1}`,
    title,
    artist,
    album,
    duration,
    genre: genreLabel,
    bitrate: '320 kbps AAC',
    language,
    artwork: defaultArtwork,
    streamUrl: '',
  }));
}

export const CURATED_TRIP100_TRACKS: Track[] = [
  ...buildCuratedTracks('trip100', 'Road Trip · Hindi', TRIP_HINDI_SEEDS, 'hindi', DEFAULT_TRIP_ART_HI),
  ...buildCuratedTracks('trip100', 'Road Trip · English', TRIP_ENGLISH_SEEDS, 'english', DEFAULT_TRIP_ART_EN),
];

export const CURATED_PARTY100_TRACKS: Track[] = [
  ...buildCuratedTracks('party100', 'Party & Club · Hindi', PARTY_HINDI_SEEDS, 'hindi', DEFAULT_PARTY_ART_HI),
  ...buildCuratedTracks('party100', 'Party & Club · English', PARTY_ENGLISH_SEEDS, 'english', DEFAULT_PARTY_ART_EN),
];

export interface CuratedCodeMatch {
  code: 'TRIP100' | 'PARTY100';
  label: string;
  tracks: Track[];
}

/**
 * Silently resolves hidden curated codes without exposing them in placeholders or UI badges.
 */
export function resolveHiddenCuratedCode(query: string): CuratedCodeMatch | null {
  const clean = query.trim().toUpperCase();
  if (clean === 'TRIP100') {
    return {
      code: 'TRIP100',
      label: 'Road-Trip Collection',
      tracks: CURATED_TRIP100_TRACKS,
    };
  }
  if (clean === 'PARTY100') {
    return {
      code: 'PARTY100',
      label: 'Party & Club Collection',
      tracks: CURATED_PARTY100_TRACKS,
    };
  }
  return null;
}
