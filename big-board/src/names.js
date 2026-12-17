'use strict';
// Census FIPS codes. The order in game save files varies by election.
const ids = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const full = 'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split('|');
const codes = '01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split(' ');
const names = Object.fromEntries(ids.map((id,i)=>[id,full[i]]));
const fips = Object.fromEntries(ids.map((id,i)=>[codes[i],id]));
const clean = s=>String(s||'').normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^0-9a-z]/g,'');
const aliases = {
 AK:{kenaipeninsula:'kenai',ketchikangateway:'ketchikan',kusilvak:'wadehampton',princeofwalesouterketchikan:'princeofwaleshyder'},
 HI:{kalawao:'maui'}, SD:{oglalalakota:'shannon'}, LA:{saintbernard:'stbernard'}, AL:{dekalb:'dekalb'}
};
function countyKey(state,name) {
 if(state==='DC') return 'dc';
 let n=clean(String(name||'').replace(/\s+(?:and Borough|County|Borough|Census Area|Municipality|Parish)$/i,'').replace(/\bcity and /i,''));
 if(state==='VA' && n==='richmondcitycounty')n='richmondcity';
 return aliases[state]?.[n]||n;
}
const shortCounty = s=>String(s||'').replace(/ County$/i,' Co').replace(/ Municipality$/i,'').replace(/ Borough$/i,' Boro');
const partyName = p=>p==='D'?'Democratic':p==='R'?'Republican':'Independent';
const raceNames = {president:'President',usSenate:'Senate',usHouse:'House',governor:'Governor',stateSenate:'State Senate',stateHouse:'State House',mayor:'Mayor',cityCouncil:'City Council',schoolBoard:'School Board',ltGovernor:'Lt. Governor',attorneyGeneral:'Attorney General',secretaryOfState:'Secretary of State',treasurer:'Treasurer',auditor:'Auditor',comptroller:'Comptroller',agricultureCommissioner:'Agriculture Commissioner',landCommissioner:'Land Commissioner',insuranceCommissioner:'Insurance Commissioner',laborCommissioner:'Labor Commissioner',superintendent:'Superintendent',corporationCommissioner:'Corporation Commission',publicServiceCommissioner:'Public Service Commission',mineInspector:'Mine Inspector',controller:'Controller',chiefFinancialOfficer:'Chief Financial Officer',railroadCommissioner:'Railroad Commissioner',taxCommissioner:'Tax Commissioner',equalization:'Board of Equalization'};
const office = t=>raceNames[t]||String(t||'Election').replace(/([a-z])([A-Z])/g,'$1 $2');
const lastName = name=>{
 const parts=String(name||'').trim().split(/\s+/);
 let a=parts.length-1;
 if(a>0 && /^(?:Jr\.?|Sr\.?|II|III|IV|V)$/i.test(parts[a]))a--;
 while(a>1 && /^(de|di|la|da|der|van|von|del|dos|du|st\.?|san)$/i.test(parts[a-1]))a--;
 return parts.slice(a).join(' ').replace(/,$/,'');
};
module.exports={ids,names,fips,clean,countyKey,shortCounty,partyName,raceNames,office,lastName};