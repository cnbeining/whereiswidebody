import type { Airport, SubRegion } from "./types";

export interface AirlineInfo {
  code: string;
  name: string;
  isNorthAmericaCarrier: boolean;
  aeroroutesTag?: string;
  aliases: string[];
}

type AirportRow = [
  iata: string, name: string, city: string, state: string | undefined, country: string,
  lat: number, lon: number, timezone: string, ...aliases: string[],
];

// Names, coordinates (rounded to six decimals), and ISO locations: OurAirports
// public-domain airports.csv (2026-11-30), https://ourairports.com/data/.
// Display cities, aliases, and IANA zones are curated. ISO subdivision prefixes
// are omitted. Toronto/YYZ and Toronto City/YTZ usage checked against AeroRoutes:
// https://www.aeroroutes.com/eng/230413-auyvr and https://www.aeroroutes.com/eng/251024-acns26ytz.
const airportRows: [SubRegion, AirportRow[]][] = [
  ["US", [
    ["ABQ", "Albuquerque International Sunport", "Albuquerque", "NM", "US", 35.039976, -106.608925, "America/Denver", "Albuquerque", "Albuquerque Sunport"],
    ["ALB", "Albany International Airport", "Albany", "NY", "US", 42.748299, -73.801697, "America/New_York", "Albany"],
    ["ATL", "Hartsfield Jackson Atlanta International Airport", "Atlanta", "GA", "US", 33.6367, -84.428101, "America/New_York", "Atlanta"],
    ["AUS", "Austin Bergstrom International Airport", "Austin", "TX", "US", 30.197535, -97.662015, "America/Chicago", "Austin"],
    ["BDL", "Bradley International Airport", "Hartford", "CT", "US", 41.938555, -72.688016, "America/New_York", "Hartford", "Bradley", "Hartford Bradley"],
    ["BHM", "Birmingham-Shuttlesworth International Airport", "Birmingham", "AL", "US", 33.562877, -86.750712, "America/Chicago", "Birmingham Alabama", "Birmingham Shuttlesworth"],
    ["BLI", "Bellingham International Airport", "Bellingham", "WA", "US", 48.792801, -122.538002, "America/Los_Angeles", "Bellingham"],
    ["BNA", "Nashville International Airport", "Nashville", "TN", "US", 36.1245, -86.6782, "America/Chicago", "Nashville"],
    ["BOI", "Boise Air Terminal/Gowen Field", "Boise", "ID", "US", 43.5644, -116.223, "America/Boise", "Boise"],
    ["BOS", "Boston Logan International Airport", "Boston", "MA", "US", 42.36197, -71.0079, "America/New_York", "Boston", "Boston Logan", "Logan Airport"],
    ["BUF", "Buffalo Niagara International Airport", "Buffalo", "NY", "US", 42.940498, -78.732201, "America/New_York", "Buffalo"],
    ["BUR", "Hollywood Burbank/Bob Hope Airport", "Burbank", "CA", "US", 34.202834, -118.35805, "America/Los_Angeles", "Burbank", "Hollywood Burbank", "Burbank Bob Hope"],
    ["BWI", "Baltimore/Washington International Thurgood Marshall Airport", "Baltimore", "MD", "US", 39.1754, -76.668297, "America/New_York", "Baltimore", "Baltimore Washington", "Baltimore BWI"],
    ["BZN", "Bozeman Yellowstone International Airport", "Bozeman", "MT", "US", 45.778853, -111.153711, "America/Denver", "Bozeman"],
    ["CHS", "Charleston International Airport", "Charleston", "SC", "US", 32.896159, -80.038151, "America/New_York", "Charleston"],
    ["CLE", "Cleveland Hopkins International Airport", "Cleveland", "OH", "US", 41.411701, -81.8498, "America/New_York", "Cleveland"],
    ["CLT", "Charlotte Douglas International Airport", "Charlotte", "NC", "US", 35.214001, -80.9431, "America/New_York", "Charlotte", "Charlotte Douglas"],
    ["CMH", "John Glenn Columbus International Airport", "Columbus", "OH", "US", 39.998001, -82.891899, "America/New_York", "Columbus", "Columbus Ohio"],
    ["CVG", "Cincinnati Northern Kentucky International Airport", "Cincinnati", "KY", "US", 39.048801, -84.667801, "America/New_York", "Cincinnati", "Cincinnati Northern Kentucky", "Covington"],
    ["DAL", "Dallas Love Field", "Dallas", "TX", "US", 32.844776, -96.847653, "America/Chicago", "Dallas Love", "Dallas Love Field", "Love Field"],
    ["DCA", "Ronald Reagan Washington National Airport", "Washington", "VA", "US", 38.8521, -77.037697, "America/New_York", "Washington Reagan", "Washington National", "Washington Reagan National", "Reagan National"],
    ["DEN", "Denver International Airport", "Denver", "CO", "US", 39.860027, -104.673792, "America/Denver", "Denver"],
    ["DFW", "Dallas Fort Worth International Airport", "Dallas–Fort Worth", "TX", "US", 32.896801, -97.038002, "America/Chicago", "Dallas–Fort Worth", "Dallas/Ft. Worth", "Dallas", "Fort Worth", "Dallas Fort Worth DFW"],
    ["DSM", "Des Moines International Airport", "Des Moines", "IA", "US", 41.534027, -93.656719, "America/Chicago", "Des Moines"],
    ["DTW", "Detroit Metropolitan Wayne County Airport", "Detroit", "MI", "US", 42.21377, -83.353786, "America/Detroit", "Detroit", "Detroit Metro"],
    ["ELP", "El Paso International Airport", "El Paso", "TX", "US", 31.809908, -106.375607, "America/Denver", "El Paso"],
    ["EWR", "Newark Liberty International Airport", "Newark", "NJ", "US", 40.6894, -74.170545, "America/New_York", "Newark", "New York Newark", "Newark Liberty", "New York EWR"],
    ["FAT", "Fresno Yosemite International Airport", "Fresno", "CA", "US", 36.775767, -119.718018, "America/Los_Angeles", "Fresno"],
    ["FLL", "Fort Lauderdale Hollywood International Airport", "Fort Lauderdale", "FL", "US", 26.072599, -80.152702, "America/New_York", "Fort Lauderdale", "Ft. Lauderdale", "Fort Lauderdale Hollywood"],
    ["GEG", "Spokane International Airport", "Spokane", "WA", "US", 47.6199, -117.533997, "America/Los_Angeles", "Spokane"],
    ["GRR", "Gerald R. Ford International Airport", "Grand Rapids", "MI", "US", 42.880798, -85.522797, "America/Detroit", "Grand Rapids", "Grand Rapids Ford"],
    ["GSP", "Greenville-Spartanburg International Airport", "Greenville–Spartanburg", "SC", "US", 34.895699, -82.218903, "America/New_York", "Greenville–Spartanburg", "Greenville SC", "Spartanburg", "Greer"],
    ["HOU", "William P. Hobby Airport", "Houston", "TX", "US", 29.645336, -95.276812, "America/Chicago", "Houston Hobby", "Houston William P. Hobby"],
    ["HPN", "Westchester County Airport", "White Plains", "NY", "US", 41.067001, -73.707603, "America/New_York", "White Plains", "Westchester", "New York Westchester"],
    ["IAD", "Washington Dulles International Airport", "Washington", "VA", "US", 38.9445, -77.455803, "America/New_York", "Washington Dulles", "Dulles"],
    ["IAH", "George Bush Intercontinental Airport", "Houston", "TX", "US", 29.9844, -95.3414, "America/Chicago", "Houston", "Houston Intercontinental", "Houston George Bush"],
    ["IND", "Indianapolis International Airport", "Indianapolis", "IN", "US", 39.7173, -86.294403, "America/Indiana/Indianapolis", "Indianapolis"],
    ["JAX", "Jacksonville International Airport", "Jacksonville", "FL", "US", 30.492469, -81.687813, "America/New_York", "Jacksonville"],
    ["JFK", "John F. Kennedy International Airport", "New York", "NY", "US", 40.639447, -73.779317, "America/New_York", "New York JFK", "New York Kennedy", "John F. Kennedy", "New York John F. Kennedy", "Kennedy Airport"],
    ["LAS", "Harry Reid International Airport", "Las Vegas", "NV", "US", 36.083361, -115.151817, "America/Los_Angeles", "Las Vegas", "Las Vegas Harry Reid", "Las Vegas McCarran", "McCarran International Airport"],
    ["LAX", "Los Angeles International Airport", "Los Angeles", "CA", "US", 33.942501, -118.407997, "America/Los_Angeles", "Los Angeles", "Los Angeles LAX"],
    ["LGA", "LaGuardia Airport", "New York", "NY", "US", 40.777199, -73.872597, "America/New_York", "New York LaGuardia", "New York LGA", "La Guardia", "New York La Guardia"],
    ["LGB", "Long Beach International Airport", "Long Beach", "CA", "US", 33.816523, -118.149891, "America/Los_Angeles", "Long Beach"],
    ["MCI", "Kansas City International Airport", "Kansas City", "MO", "US", 39.301699, -94.713893, "America/Chicago", "Kansas City"],
    ["MCO", "Orlando International Airport", "Orlando", "FL", "US", 28.429399, -81.308998, "America/New_York", "Orlando"],
    ["MDW", "Chicago Midway International Airport", "Chicago", "IL", "US", 41.785999, -87.752403, "America/Chicago", "Chicago Midway", "Midway Airport"],
    ["MEM", "Frederick W. Smith International Airport", "Memphis", "TN", "US", 35.043845, -89.97634, "America/Chicago", "Memphis"],
    ["MIA", "Miami International Airport", "Miami", "FL", "US", 25.796011, -80.289751, "America/New_York", "Miami"],
    ["MKE", "General Mitchell International Airport", "Milwaukee", "WI", "US", 42.947201, -87.896599, "America/Chicago", "Milwaukee"],
    ["MSP", "Minneapolis–Saint Paul International Airport / Wold–Chamberlain Field", "Minneapolis", "MN", "US", 44.880081, -93.221741, "America/Chicago", "Minneapolis", "Minneapolis St. Paul", "Minneapolis Saint Paul"],
    ["MSY", "Louis Armstrong New Orleans International Airport", "New Orleans", "LA", "US", 29.993401, -90.264673, "America/Chicago", "New Orleans"],
    ["OAK", "Oakland San Francisco Bay Airport", "Oakland", "CA", "US", 37.720085, -122.221184, "America/Los_Angeles", "Oakland", "San Francisco Bay Oakland", "Oakland International Airport", "Oakland San Francisco Bay"],
    ["OKC", "OKC Will Rogers World Airport", "Oklahoma City", "OK", "US", 35.393388, -97.598248, "America/Chicago", "Oklahoma City"],
    ["OMA", "Eppley Airfield", "Omaha", "NE", "US", 41.3032, -95.894096, "America/Chicago", "Omaha"],
    ["ONT", "Ontario International Airport", "Ontario", "CA", "US", 34.056, -117.600998, "America/Los_Angeles", "Ontario California", "Ontario CA", "Los Angeles Ontario"],
    ["ORD", "Chicago O'Hare International Airport", "Chicago", "IL", "US", 41.9786, -87.9048, "America/Chicago", "Chicago O'Hare", "Chicago O Hare", "O'Hare", "Chicago ORD"],
    ["ORF", "Norfolk International Airport", "Norfolk", "VA", "US", 36.895341, -76.201, "America/New_York", "Norfolk"],
    ["PBI", "President Donald J. Trump International Airport", "West Palm Beach", "FL", "US", 26.683201, -80.095596, "America/New_York", "West Palm Beach", "Palm Beach", "Palm Beach International Airport"],
    ["PDX", "Portland International Airport", "Portland", "OR", "US", 45.588699, -122.598, "America/Los_Angeles", "Portland", "Portland Oregon"],
    ["PHL", "Philadelphia International Airport", "Philadelphia", "PA", "US", 39.871899, -75.241096, "America/New_York", "Philadelphia"],
    ["PHX", "Phoenix Sky Harbor International Airport", "Phoenix", "AZ", "US", 33.435302, -112.005905, "America/Phoenix", "Phoenix"],
    ["PIT", "Pittsburgh International Airport", "Pittsburgh", "PA", "US", 40.491501, -80.232903, "America/New_York", "Pittsburgh"],
    ["PNS", "Pensacola International Airport", "Pensacola", "FL", "US", 30.472718, -87.186639, "America/Chicago", "Pensacola"],
    ["PSP", "Palm Springs International Airport", "Palm Springs", "CA", "US", 33.8297, -116.507004, "America/Los_Angeles", "Palm Springs"],
    ["PVD", "Rhode Island T. F. Green International Airport", "Providence", "RI", "US", 41.725038, -71.425668, "America/New_York", "Providence", "Providence T. F. Green", "Warwick"],
    ["RDU", "Raleigh-Durham International Airport", "Raleigh–Durham", "NC", "US", 35.878659, -78.7873, "America/New_York", "Raleigh–Durham", "Raleigh", "Durham"],
    ["RIC", "Richmond International Airport", "Richmond", "VA", "US", 37.505199, -77.319702, "America/New_York", "Richmond"],
    ["RNO", "Reno Tahoe International Airport", "Reno", "NV", "US", 39.4991, -119.767998, "America/Los_Angeles", "Reno"],
    ["ROC", "Frederick Douglass Greater Rochester International Airport", "Rochester", "NY", "US", 43.1189, -77.672401, "America/New_York", "Rochester"],
    ["RSW", "Southwest Florida International Airport", "Fort Myers", "FL", "US", 26.534685, -81.752816, "America/New_York", "Fort Myers", "Ft. Myers", "Southwest Florida"],
    ["SAN", "San Diego International Airport", "San Diego", "CA", "US", 32.733601, -117.190002, "America/Los_Angeles", "San Diego"],
    ["SAT", "San Antonio International Airport", "San Antonio", "TX", "US", 29.533701, -98.469803, "America/Chicago", "San Antonio"],
    ["SAV", "Savannah Hilton Head International Airport", "Savannah", "GA", "US", 32.126591, -81.19998, "America/New_York", "Savannah"],
    ["SDF", "Louisville Muhammad Ali International Airport", "Louisville", "KY", "US", 38.1706, -85.735076, "America/Kentucky/Louisville", "Louisville"],
    ["SEA", "Seattle–Tacoma International Airport", "Seattle", "WA", "US", 47.447943, -122.310276, "America/Los_Angeles", "Seattle", "Seattle Tacoma", "Sea-Tac"],
    ["SFB", "Orlando Sanford International Airport", "Orlando", "FL", "US", 28.774277, -81.234626, "America/New_York", "Orlando Sanford", "Sanford Florida"],
    ["SFO", "San Francisco International Airport", "San Francisco", "CA", "US", 37.619806, -122.374821, "America/Los_Angeles", "San Francisco", "San Francisco SFO"],
    ["SJC", "Mineta San Jose International Airport", "San Jose", "CA", "US", 37.362452, -121.929188, "America/Los_Angeles", "San Jose California", "San Jose CA", "San Jose Mineta", "Silicon Valley San Jose"],
    ["SLC", "Salt Lake City International Airport", "Salt Lake City", "UT", "US", 40.78886, -111.979866, "America/Denver", "Salt Lake City"],
    ["SMF", "Sacramento International Airport", "Sacramento", "CA", "US", 38.6954, -121.591003, "America/Los_Angeles", "Sacramento"],
    ["SNA", "John Wayne Orange County International Airport", "Santa Ana", "CA", "US", 33.675063, -117.869281, "America/Los_Angeles", "Santa Ana", "Orange County", "John Wayne", "Santa Ana Orange County"],
    ["SRQ", "Sarasota Bradenton International Airport", "Sarasota–Bradenton", "FL", "US", 27.394631, -82.554359, "America/New_York", "Sarasota–Bradenton", "Sarasota", "Bradenton"],
    ["STL", "St. Louis Lambert International Airport", "St Louis", "MO", "US", 38.748697, -90.370003, "America/Chicago", "St Louis", "Saint Louis"],
    ["SYR", "Syracuse Hancock International Airport", "Syracuse", "NY", "US", 43.111198, -76.1063, "America/New_York", "Syracuse"],
    ["TPA", "Tampa International Airport", "Tampa", "FL", "US", 27.9755, -82.533203, "America/New_York", "Tampa"],
    ["TUL", "Tulsa International Airport", "Tulsa", "OK", "US", 36.197084, -95.886225, "America/Chicago", "Tulsa"],
    ["TUS", "Tucson International Airport", "Tucson", "AZ", "US", 32.115004, -110.938053, "America/Phoenix", "Tucson"],
    ["TYS", "McGhee Tyson Airport", "Knoxville", "TN", "US", 35.811001, -83.994003, "America/New_York", "Knoxville"],
  ]],
  ["US", [
    ["HNL", "Daniel K. Inouye International Airport", "Honolulu", "HI", "US", 21.318387, -157.92567, "Pacific/Honolulu", "Honolulu", "Honolulu Daniel K. Inouye"],
    ["ITO", "Hilo International Airport", "Hilo", "HI", "US", 19.72135, -155.045428, "Pacific/Honolulu", "Hilo"],
    ["KOA", "Ellison Onizuka Kona International Airport at Keāhole", "Kailua-Kona", "HI", "US", 19.738783, -156.045603, "Pacific/Honolulu", "Kailua-Kona", "Kona"],
    ["LIH", "Lihue Airport", "Lihue", "HI", "US", 21.974393, -159.337146, "Pacific/Honolulu", "Lihue"],
    ["OGG", "Kahului International Airport", "Kahului", "HI", "US", 20.896263, -156.431837, "Pacific/Honolulu", "Kahului", "Maui", "Maui Kahului"],
  ]],
  ["US", [
    ["ANC", "Ted Stevens Anchorage International Airport", "Anchorage", "AK", "US", 61.179004, -149.992561, "America/Anchorage", "Anchorage", "Anchorage Ted Stevens"],
    ["FAI", "Fairbanks International Airport", "Fairbanks", "AK", "US", 64.815102, -147.856003, "America/Anchorage", "Fairbanks"],
    ["JNU", "Juneau International Airport", "Juneau", "AK", "US", 58.354935, -134.574416, "America/Juneau", "Juneau"],
    ["KTN", "Ketchikan International Airport", "Ketchikan", "AK", "US", 55.355598, -131.714004, "America/Sitka", "Ketchikan"],
  ]],
  ["Canada", [
    ["YDF", "Deer Lake Airport", "Deer Lake", "NL", "CA", 49.208159, -57.396147, "America/St_Johns", "Deer Lake"],
    ["YEG", "Edmonton International Airport", "Edmonton", "AB", "CA", 53.3097, -113.580002, "America/Edmonton", "Edmonton"],
    ["YFC", "Fredericton International Airport", "Fredericton", "NB", "CA", 45.868697, -66.529891, "America/Moncton", "Fredericton"],
    ["YHM", "John C. Munro Hamilton International Airport", "Hamilton", "ON", "CA", 43.171308, -79.929416, "America/Toronto", "Hamilton Ontario", "Toronto Hamilton"],
    ["YHZ", "Halifax / Stanfield International Airport", "Halifax", "NS", "CA", 44.880798, -63.508598, "America/Halifax", "Halifax", "Halifax Stanfield"],
    ["YKF", "Region of Waterloo International Airport", "Breslau", "ON", "CA", 43.4608, -80.378601, "America/Toronto", "Breslau", "Kitchener", "Waterloo", "Kitchener-Waterloo"],
    ["YLW", "Kelowna International Airport", "Kelowna", "BC", "CA", 49.9561, -119.377998, "America/Vancouver", "Kelowna"],
    ["YOW", "Ottawa Macdonald-Cartier International Airport", "Ottawa", "ON", "CA", 45.322498, -75.669197, "America/Toronto", "Ottawa"],
    ["YQB", "Quebec Jean Lesage International Airport", "Quebec", "QC", "CA", 46.7911, -71.393303, "America/Toronto", "Quebec", "Quebec City"],
    ["YQM", "Greater Moncton Roméo LeBlanc International Airport", "Moncton", "NB", "CA", 46.113189, -64.67719, "America/Moncton", "Moncton"],
    ["YQR", "Regina International Airport", "Regina", "SK", "CA", 50.431938, -104.660906, "America/Regina", "Regina"],
    ["YQX", "Gander International Airport", "Gander", "NL", "CA", 48.936258, -54.567719, "America/St_Johns", "Gander"],
    ["YSJ", "Saint John Airport", "Saint John", "NB", "CA", 45.316101, -65.890297, "America/Moncton", "Saint John"],
    ["YTZ", "Billy Bishop Toronto City Airport", "Toronto", "ON", "CA", 43.627852, -79.39553, "America/Toronto", "Toronto City", "Billy Bishop", "Toronto Billy Bishop", "Toronto Island"],
    ["YUL", "Montreal / Pierre Elliott Trudeau International Airport", "Montréal", "QC", "CA", 45.467837, -73.742294, "America/Toronto", "Montréal", "Montreal Trudeau", "Montreal Dorval"],
    ["YVR", "Vancouver International Airport", "Vancouver", "BC", "CA", 49.193901, -123.183998, "America/Vancouver", "Vancouver", "Vancouver British Columbia"],
    ["YWG", "Winnipeg / James Armstrong Richardson International Airport", "Winnipeg", "MB", "CA", 49.91, -97.239899, "America/Winnipeg", "Winnipeg"],
    ["YXE", "Saskatoon John G. Diefenbaker International Airport", "Saskatoon", "SK", "CA", 52.170723, -106.700793, "America/Regina", "Saskatoon"],
    ["YXU", "London International Airport", "London", "ON", "CA", 43.032845, -81.149003, "America/Toronto", "London Ontario", "London ON"],
    ["YXX", "Abbotsford International Airport", "Abbotsford", "BC", "CA", 49.025299, -122.361, "America/Vancouver", "Abbotsford", "Vancouver Abbotsford"],
    ["YXY", "Whitehorse / Erik Nielsen International Airport", "Whitehorse", "YT", "CA", 60.708533, -135.065705, "America/Whitehorse", "Whitehorse"],
    ["YYC", "Calgary International Airport", "Calgary", "AB", "CA", 51.118822, -114.009933, "America/Edmonton", "Calgary"],
    ["YYG", "Charlottetown Airport", "Charlottetown", "PE", "CA", 46.288911, -63.125174, "America/Halifax", "Charlottetown"],
    ["YYJ", "Victoria International Airport", "Victoria", "BC", "CA", 48.647201, -123.427792, "America/Vancouver", "Victoria", "Victoria British Columbia"],
    ["YYT", "St. John's International Airport", "St. John's", "NL", "CA", 47.618599, -52.7519, "America/St_Johns", "St. John's Newfoundland", "Saint John's Newfoundland"],
    ["YYZ", "Toronto Pearson International Airport", "Toronto", "ON", "CA", 43.675935, -79.629421, "America/Toronto", "Toronto", "Toronto Pearson", "Pearson Airport", "Toronto Lester B. Pearson"],
    ["YZF", "Yellowknife International Airport", "Yellowknife", "NT", "CA", 62.462799, -114.440002, "America/Edmonton", "Yellowknife"],
  ]],
  ["Mexico", [
    ["ACA", "General Juan N. Álvarez International Airport", "Acapulco", "GRO", "MX", 16.757126, -99.753113, "America/Mexico_City", "Acapulco"],
    ["AGU", "Aguascalientes International Airport", "Aguascalientes", "AGU", "MX", 21.699589, -102.318372, "America/Mexico_City", "Aguascalientes"],
    ["BJX", "Guanajuato International Airport", "Silao", "GUA", "MX", 20.992695, -101.480284, "America/Mexico_City", "Silao"],
    ["CME", "Ciudad del Carmen International Airport", "Ciudad del Carmen", "CAM", "MX", 18.651516, -91.799355, "America/Merida", "Ciudad del Carmen"],
    ["CUL", "Bachigualato Federal International Airport", "Culiacán", "SIN", "MX", 24.76504, -107.475228, "America/Mazatlan", "Culiacán"],
    ["CUN", "Cancún International Airport", "Cancún", "ROO", "MX", 21.040817, -86.87347, "America/Cancun", "Cancún"],
    ["CUU", "General Roberto Fierro Villalobos International Airport", "Chihuahua", "CHH", "MX", 28.702649, -105.963764, "America/Chihuahua", "Chihuahua"],
    ["CZM", "Cozumel International Airport", "Cozumel", "ROO", "MX", 20.514922, -86.928538, "America/Cancun", "Cozumel"],
    ["GDL", "Guadalajara International Airport", "Guadalajara", "JAL", "MX", 20.523342, -103.310108, "America/Mexico_City", "Guadalajara"],
    ["HMO", "General Ignacio L. Pesqueira International Airport", "Hermosillo", "SON", "MX", 29.092811, -111.053015, "America/Hermosillo", "Hermosillo"],
    ["HUX", "Bahías de Huatulco International Airport", "Huatulco", "OAX", "MX", 15.775437, -96.260456, "America/Mexico_City", "Huatulco"],
    ["LAP", "Manuel Márquez de León International Airport", "La Paz", "BCS", "MX", 24.072331, -110.362662, "America/Mazatlan", "La Paz"],
    ["LTO", "Loreto International Airport", "Loreto", "BCS", "MX", 25.989549, -111.348408, "America/Mazatlan", "Loreto"],
    ["MEX", "Mexico City Benito Juárez International Airport", "Mexico City", "CMX", "MX", 19.435822, -99.07033, "America/Mexico_City", "Mexico City", "Mexico City Benito Juárez", "Mexico City MEX", "Benito Juárez International Airport"],
    ["MID", "Manuel Crescencio Rejón International Airport", "Mérida", "YUC", "MX", 20.930485, -89.645462, "America/Merida", "Mérida"],
    ["MTY", "Monterrey International Airport", "Monterrey", "NLE", "MX", 25.778521, -100.106989, "America/Monterrey", "Monterrey"],
    ["MZT", "General Rafael Buelna International Airport", "Mazatlán", "SIN", "MX", 23.162823, -106.264517, "America/Mazatlan", "Mazatlán"],
    ["NLU", "Felipe Ángeles International Airport", "Mexico City", "MEX", "MX", 19.743824, -99.01507, "America/Mexico_City", "Mexico City Santa Lucia", "Mexico City Santa Lucía Felipe Ángeles", "Mexico City Felipe Ángeles", "Felipe Ángeles", "Felipe Angeles International", "Santa Lucia"],
    ["OAX", "Xoxocotlán International Airport", "Oaxaca", "OAX", "MX", 16.998773, -96.726092, "America/Mexico_City", "Oaxaca"],
    ["PBC", "Hermanos Serdán International Airport", "Puebla", "PUE", "MX", 19.158465, -98.371582, "America/Mexico_City", "Puebla"],
    ["PVR", "Puerto Vallarta International Airport", "Puerto Vallarta", "JAL", "MX", 20.679913, -105.254391, "America/Mexico_City", "Puerto Vallarta"],
    ["PXM", "Puerto Escondido International Airport", "Puerto Escondido", "OAX", "MX", 15.876808, -97.0891, "America/Mexico_City", "Puerto Escondido"],
    ["QRO", "Querétaro Intercontinental Airport", "Querétaro", "QUE", "MX", 20.618779, -100.186449, "America/Mexico_City", "Querétaro"],
    ["SJD", "Los Cabos International Airport", "San José del Cabo", "BCS", "MX", 23.151919, -109.720731, "America/Mazatlan", "San José del Cabo", "Los Cabos"],
    ["SLP", "Ponciano Arriaga International Airport", "San Luis Potosí", "SLP", "MX", 22.262026, -100.935692, "America/Mexico_City", "San Luis Potosí"],
    ["TAM", "General Francisco Javier Mina International Airport", "Tampico", "TAM", "MX", 22.292622, -97.867058, "America/Mexico_City", "Tampico", "Ciudad Madero"],
    ["TIJ", "General Abelardo L. Rodriguez International Airport", "Tijuana", "BCN", "MX", 32.541043, -116.969976, "America/Tijuana", "Tijuana"],
    ["TQO", "Felipe Carrillo Puerto International Airport Tulum", "Tulum", "ROO", "MX", 20.172098, -87.660272, "America/Cancun", "Tulum", "Tulum Felipe Carrillo Puerto"],
    ["VER", "General Heriberto Jara International Airport", "Veracruz", "VER", "MX", 19.139589, -96.188602, "America/Mexico_City", "Veracruz"],
    ["VSA", "Carlos Rovirosa Pérez International Airport", "Villahermosa", "TAB", "MX", 17.994283, -92.818199, "America/Mexico_City", "Villahermosa"],
    ["ZIH", "Ixtapa-Zihuatanejo International Airport", "Ixtapa", "GRO", "MX", 17.601771, -101.460629, "America/Mexico_City", "Ixtapa", "Ixtapa Zihuatanejo", "Zihuatanejo"],
  ]],
  ["Caribbean", [
    ["ANU", "V. C. Bird International Airport", "Osbourn", "03", "AG", 17.1367, -61.792702, "America/Antigua", "Osbourn", "Antigua", "V.C. Bird"],
    ["AUA", "Queen Beatrix International Airport", "Oranjestad", undefined, "AW", 12.501056, -70.014281, "America/Aruba", "Oranjestad", "Aruba"],
    ["AZS", "Samaná El Catey International Airport", "Samaná", "20", "DO", 19.269259, -69.737405, "America/Santo_Domingo", "Samaná"],
    ["BDA", "L.F. Wade International Airport", "Hamilton", undefined, "BM", 32.363802, -64.67824, "Atlantic/Bermuda", "Bermuda", "Hamilton Bermuda"],
    ["BGI", "Grantley Adams International Airport", "Bridgetown", "01", "BB", 13.074667, -59.491034, "America/Barbados", "Bridgetown", "Barbados"],
    ["BON", "Flamingo International Airport", "Kralendijk", "BO", "BQ", 12.131, -68.268501, "America/Kralendijk", "Kralendijk", "Bonaire"],
    ["BQN", "Rafael Hernández International Airport", "Aguadilla", undefined, "PR", 18.4949, -67.129402, "America/Puerto_Rico", "Aguadilla", "Aguadilla Puerto Rico"],
    ["CAP", "Cap Haitien International Airport", "Cap-Haïtien", "ND", "HT", 19.725547, -72.20071, "America/Port-au-Prince", "Cap-Haïtien"],
    ["CMW", "Ignacio Agramonte International Airport", "Camagüey", "09", "CU", 21.419909, -77.848039, "America/Havana", "Camagüey"],
    ["CUR", "Hato International Airport", "Willemstad", undefined, "CW", 12.1889, -68.959801, "America/Curacao", "Willemstad"],
    ["DOM", "Douglas-Charles Airport", "Marigot", "02", "DM", 15.546673, -61.301082, "America/Dominica", "Marigot", "Dominica", "Dominica Douglas-Charles"],
    ["EIS", "Terrance B. Lettsome International Airport", "Beef Island", undefined, "VG", 18.445492, -64.541707, "America/Tortola", "Beef Island", "Tortola", "British Virgin Islands"],
    ["FDF", "Martinique Aimé Césaire International Airport", "Fort-de-France", undefined, "MQ", 14.591, -61.003201, "America/Martinique", "Fort-de-France", "Martinique"],
    ["FPO", "Grand Bahama International Airport", "Freeport", "FP", "BS", 26.557996, -78.695583, "America/Nassau", "Freeport", "Grand Bahama"],
    ["GCM", "Owen Roberts International Airport", "George Town", "GC", "KY", 19.292801, -81.357697, "America/Cayman", "George Town", "Grand Cayman"],
    ["GGT", "Exuma International Airport", "Moss Town", "EX", "BS", 23.562599, -75.877998, "America/Nassau", "Moss Town", "Exuma", "Great Exuma"],
    ["GND", "Maurice Bishop International Airport", "Saint George's", "GE", "GD", 12.003996, -61.785302, "America/Grenada", "Saint George's", "Grenada", "St. George's"],
    ["HAV", "José Martí International Airport", "Havana", "03", "CU", 22.989201, -82.409103, "America/Havana", "Havana"],
    ["HOG", "Frank Pais International Airport", "Holguín", "11", "CU", 20.785148, -76.315526, "America/Havana", "Holguín"],
    ["KIN", "Norman Manley International Airport", "Kingston", "01", "JM", 17.935699, -76.787498, "America/Jamaica", "Kingston Jamaica", "Kingston Norman Manley"],
    ["LRM", "Casa De Campo International Airport", "La Romana", "12", "DO", 18.452222, -68.911111, "America/Santo_Domingo", "La Romana"],
    ["MBJ", "Sangster International Airport", "Montego Bay", "08", "JM", 18.50342, -77.91323, "America/Jamaica", "Montego Bay"],
    ["NAS", "Lynden Pindling International Airport", "Nassau", "NP", "BS", 25.039, -77.466202, "America/Nassau", "Nassau"],
    ["PAP", "Toussaint Louverture International Airport", "Port-au-Prince", "OU", "HT", 18.580023, -72.292596, "America/Port-au-Prince", "Port-au-Prince"],
    ["PLS", "Providenciales International Airport", "Providenciales", "PR", "TC", 21.773697, -72.268321, "America/Grand_Turk", "Providenciales", "Turks and Caicos"],
    ["POP", "Gregorio Luperon International Airport", "Puerto Plata", "18", "DO", 19.7579, -70.57, "America/Santo_Domingo", "Puerto Plata"],
    ["POS", "Piarco International Airport", "Port of Spain", "TUP", "TT", 10.59535, -61.337568, "America/Port_of_Spain", "Port of Spain", "Trinidad", "Port of Spain Piarco"],
    ["PSE", "Mercedita International Airport", "Ponce", undefined, "PR", 18.008301, -66.563004, "America/Puerto_Rico", "Ponce"],
    ["PTP", "Maryse Condé International Airport", "Pointe-à-Pitre", undefined, "GP", 16.265443, -61.532754, "America/Guadeloupe", "Pointe-à-Pitre", "Guadeloupe"],
    ["PUJ", "Punta Cana International Airport", "Punta Cana", "11", "DO", 18.567093, -68.364558, "America/Santo_Domingo", "Punta Cana"],
    ["SCU", "Antonio Maceo International Airport", "Santiago de Cuba", "13", "CU", 19.97474, -75.835504, "America/Havana", "Santiago Cuba"],
    ["SDQ", "Las Américas International Airport", "Santo Domingo", "01", "DO", 18.429701, -69.6689, "America/Santo_Domingo", "Santo Domingo", "Santo Domingo Las Américas"],
    ["SJU", "Luis Munoz Marin International Airport", "San Juan", undefined, "PR", 18.4394, -66.001801, "America/Puerto_Rico", "San Juan"],
    ["SKB", "Robert L. Bradshaw International Airport", "Basseterre", undefined, "KN", 17.310845, -62.719117, "America/St_Kitts", "Basseterre", "St. Kitts", "Saint Kitts"],
    ["SLU", "George F. L. Charles Airport", "Castries", "02", "LC", 14.0202, -60.992901, "America/St_Lucia", "Castries", "St. Lucia Vigie", "Saint Lucia Vigie", "Vigie"],
    ["SNU", "Abel Santamaria International Airport", "Santa Clara", "05", "CU", 22.492215, -79.943119, "America/Havana", "Santa Clara"],
    ["STI", "Cibao International Airport", "Santiago de los Caballeros", "25", "DO", 19.40406, -70.604431, "America/Santo_Domingo", "Santiago Dominican Republic", "Santiago Cibao"],
    ["STT", "Cyril E. King Airport", "Charlotte Amalie", "ST", "VI", 18.337243, -64.973349, "America/St_Thomas", "Charlotte Amalie", "St. Thomas", "Saint Thomas"],
    ["STX", "Henry E. Rohlsen Airport", "Christiansted", "SC", "VI", 17.701413, -64.802608, "America/St_Thomas", "Christiansted", "St. Croix", "Saint Croix"],
    ["SVD", "Argyle International Airport", "Kingstown", "04", "VC", 13.159725, -61.148801, "America/St_Vincent", "Kingstown", "St. Vincent", "Saint Vincent"],
    ["SXM", "Princess Juliana International Airport", "Sint Maarten", undefined, "SX", 18.041, -63.108898, "America/Lower_Princes", "Sint Maarten", "St. Maarten", "Saint Maarten", "St. Martin", "Saint Martin", "Princess Juliana"],
    ["TAB", "A.N.R. Robinson International Airport", "Scarborough", "TOB", "TT", 11.149571, -60.831298, "America/Port_of_Spain", "Scarborough", "Tobago"],
    ["UVF", "Hewanorra International Airport", "Vieux Fort", "11", "LC", 13.7332, -60.952599, "America/St_Lucia", "Vieux Fort", "St. Lucia Hewanorra", "Saint Lucia Hewanorra", "Hewanorra", "St. Lucia Vieux Fort"],
    ["VRA", "Juan Gualberto Gomez International Airport", "Matanzas", "04", "CU", 23.034401, -81.435303, "America/Havana", "Matanzas", "Varadero"],
  ]],
  ["Central America", [
    ["BZE", "Philip S. W. Goldson International Airport", "Belize City", "BZ", "BZ", 17.539951, -88.303556, "America/Belize", "Belize City", "Belize City Goldson"],
    ["GUA", "La Aurora International Airport", "Guatemala City", "GU", "GT", 14.582896, -90.527515, "America/Guatemala", "Guatemala City"],
    ["LIR", "Daniel Oduber Quirós International Airport", "Liberia", "G", "CR", 10.5933, -85.544403, "America/Costa_Rica", "Liberia", "Liberia Costa Rica", "Guanacaste", "Guanacaste Airport"],
    ["MGA", "Augusto C. Sandino (Managua) International Airport", "Managua", "MN", "NI", 12.1415, -86.168198, "America/Managua", "Managua"],
    ["PTY", "Tocumen International Airport", "Panama City", "8", "PA", 9.07136, -79.383499, "America/Panama", "Panama City", "Panama City Tocumen", "Panama City Panama"],
    ["RTB", "Juan Manuel Gálvez International Airport", "Roatán", "IB", "HN", 16.316799, -86.523003, "America/Tegucigalpa", "Roatán", "Roatán Bay Islands"],
    ["SAL", "El Salvador International Airport Saint Óscar Arnulfo Romero y Galdámez", "San Salvador", "PA", "SV", 13.44447, -89.055784, "America/El_Salvador", "San Salvador"],
    ["SAP", "Ramón Villeda Morales International Airport", "San Pedro Sula", "CR", "HN", 15.4526, -87.923599, "America/Tegucigalpa", "San Pedro Sula"],
    ["SJO", "Juan Santamaría International Airport", "San José", "A", "CR", 9.99386, -84.208801, "America/Costa_Rica", "San Jose (Costa Rica)", "San Jose Juan Santamaría", "Juan Santamaría"],
    ["TGU", "Toncontín Airport", "Tegucigalpa", "FM", "HN", 14.0609, -87.217201, "America/Tegucigalpa", "Tegucigalpa", "Tegucigalpa Toncontín"],
    ["XPL", "Palmerola International Airport", "Palmerola", "CM", "HN", 14.3824, -87.621201, "America/Tegucigalpa", "Palmerola", "Tegucigalpa Palmerola", "Comayagua"],
  ]],
];

export const AIRPORTS_BY_IATA: Record<string, Airport> = Object.create(null);
for (const [subRegion, rows] of airportRows) {
  for (const [iata, name, city, state, country, lat, lon, timezone, ...aliases] of rows) {
    AIRPORTS_BY_IATA[iata] = {
      iata, name, city, state: state ?? null,
      country, region: subRegion, latitude: lat, longitude: lon, timezone, aliases,
    };
  }
}

export const AIRPORTS: Airport[] = Object.values(AIRPORTS_BY_IATA);
for (const [iata, aliases] of Object.entries({
  YYZ: ["Toronto Pearson"], YUL: ["Montreal", "Montréal"], YQB: ["Québec City"],
  ORD: ["Chicago O’Hare"], DFW: ["Dallas/Fort Worth", "Dallas Ft. Worth"],
  IAH: ["Houston Bush"], MSP: ["Minneapolis/St. Paul"], SEA: ["Seattle/Tacoma"],
  SJC: ["San Jose (US)"], SJO: ["San Jose Costa Rica"], OGG: ["Maui"], LIH: ["Kauai"],
  ANU: ["Antigua"], UVF: ["St. Lucia"], BZE: ["Belize City"],
})) AIRPORTS_BY_IATA[iata].aliases.push(...aliases);
AIRPORTS_BY_IATA.LIR.aliases = AIRPORTS_BY_IATA.LIR.aliases.filter(alias => alias !== "Liberia");

 type AirlineRow = [code: string, name: string, isNorthAmericaCarrier: boolean, ...aliases: string[]];

// The flag is the operator's home region (including Central America), not a
// claim about traffic rights on a particular leg.
const airlineRows: AirlineRow[] = [
  ["AA", "American Airlines", true, "American"],
  ["AC", "Air Canada", true],
  ["AF", "Air France", false],
  ["AM", "Aeroméxico", true, "Aero Mexico"],
  ["AR", "Aerolíneas Argentinas", false],
  ["AS", "Alaska Airlines", true, "Alaska"],
  ["AV", "Avianca", false],
  ["B6", "JetBlue Airways", true, "JetBlue", "Jet Blue"],
  ["BA", "British Airways", false],
  ["BR", "EVA Air", false, "EVA Airways", "EVA"],
  ["CA", "Air China", false],
  ["CI", "China Airlines", false],
  ["CM", "Copa Airlines", true, "Copa"],
  ["CX", "Cathay Pacific", false, "Cathay Pacific Airways", "Cathay"],
  ["DE", "Condor", false, "Condor Flugdienst"],
  ["DL", "Delta Air Lines", true, "Delta Airlines", "Delta"],
  ["EK", "Emirates", false],
  ["ET", "Ethiopian Airlines", false, "Ethiopian"],
  ["EY", "Etihad Airways", false, "Etihad"],
  ["F8", "Flair Airlines", true, "Flair"],
  ["F9", "Frontier Airlines", true, "Frontier"],
  ["FI", "Icelandair", false, "Iceland Air"],
  ["HA", "Hawaiian Airlines", true, "Hawaiian"],
  ["IB", "Iberia", false, "Iberia Airlines"],
  ["JL", "Japan Airlines", false, "JAL"],
  ["JX", "STARLUX Airlines", false, "Starlux", "Star Lux Airlines"],
  ["KE", "Korean Air", false, "Korean Air Lines"],
  ["KL", "KLM Royal Dutch Airlines", false, "KLM", "Royal Dutch Airlines"],
  ["LA", "LATAM Airlines", false, "LATAM", "LATAM Airlines Chile"],
  ["LH", "Lufthansa", false],
  ["NH", "All Nippon Airways", false, "ANA", "ANA All Nippon Airways"],
  ["NK", "Spirit Airlines", true, "Spirit"],
  ["OZ", "Asiana Airlines", false, "Asiana"],
  ["PD", "Porter Airlines", true, "Porter"],
  ["PR", "Philippine Airlines", false],
  ["QR", "Qatar Airways", false],
  ["SQ", "Singapore Airlines", false],
  ["SV", "Saudia", false, "Saudi Arabian Airlines", "Saudi Airlines"],
  ["TK", "Turkish Airlines", false, "Türk Hava Yolları"],
  ["TS", "Air Transat", true],
  ["UA", "United Airlines", true, "United"],
  ["UX", "Air Europa", false],
  ["VS", "Virgin Atlantic", false, "Virgin Atlantic Airways"],
  ["WN", "Southwest Airlines", true, "Southwest"],
  ["VB", "Viva", true, "Viva Aerobus", "VivaAerobus"],
  ["WS", "WestJet", true, "West Jet"],
  ["Y4", "Volaris", true, "Volaris Airlines"],
  ["YP", "Air Premia", false],
];

export const AIRLINES_BY_CODE: Record<string, AirlineInfo> = Object.create(null);
for (const [code, name, isNorthAmericaCarrier, ...aliases] of airlineRows) {
  AIRLINES_BY_CODE[code] = { code, name, isNorthAmericaCarrier, aliases };
}

function normalizeName(text: string): string {
  return text.normalize("NFKD").toLowerCase()
    .replace(/\p{M}/gu, "").replace(/['‘’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function indexNames<T extends { name: string; aliases: string[] }>(entries: T[]): Map<string, T | null> {
  const index = new Map<string, T | null>();
  for (const entry of entries) {
    for (const name of [entry.name, ...entry.aliases]) {
      const key = normalizeName(name);
      if (!key) continue;
      const existing = index.get(key);
      // Duplicate spellings of one airport are fine; shared names stay ambiguous.
      index.set(key, existing === undefined || existing === entry ? entry : null);
    }
  }
  return index;
}

const airportsByName = indexNames(Object.values(AIRPORTS_BY_IATA));
const airlinesByName = indexNames(Object.values(AIRLINES_BY_CODE));
const ambiguousAirportNames = new Set(["new york", "new york city", "nyc", "washington", "chicago", "london", "san jose"]);

function getAirportByCode(text: string): Airport | null {
  if (!/^[a-z]{3}$/i.test(text)) return null;
  const iata = text.toUpperCase();
  // AeroRoutes uses DJT after the rename (https://www.aeroroutes.com/eng/260812-ua4q26sfo).
  // Keep the requested PBI key to represent both designators with one record.
  return AIRPORTS_BY_IATA[iata === "DJT" ? "PBI" : iata] ?? null;
}

export function resolveAirport(text: string): Airport | null {
  if (typeof text !== "string") return null;
  const airport = getAirportByCode(text.trim());
  if (airport) return airport;
  const key = normalizeName(text);
  return ambiguousAirportNames.has(key) ? null : airportsByName.get(key) ?? null;
}

export function isNorthAmericaAirport(iata: string): boolean {
  return typeof iata === "string" && getAirportByCode(iata.trim()) !== null;
}

export function greatCircleDistanceKm(a: Airport, b: Airport): number {
  const radians = Math.PI / 180;
  const lat1 = a.latitude * radians;
  const lat2 = b.latitude * radians;
  const h = Math.sin((lat2 - lat1) / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin((b.longitude - a.longitude) * radians / 2) ** 2;
  const clamped = Math.max(0, Math.min(1, h));
  return Math.round(2 * 6371.0088 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped)));
}

export function resolveAirline(text: string): AirlineInfo | null {
  if (typeof text !== "string") return null;
  const value = text.trim();
  const airline = /^[a-z0-9]{2}$/i.test(value) ? AIRLINES_BY_CODE[value.toUpperCase()] : undefined;
  return airline ?? airlinesByName.get(normalizeName(value)) ?? null;
}
