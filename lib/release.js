const BUILD='beta-mobile-text-v7';
function releaseConfig(environment){
  return {BETA:true,PUBLIC_BETA:environment==='production',BUILD};
}
module.exports={releaseConfig,BUILD};
