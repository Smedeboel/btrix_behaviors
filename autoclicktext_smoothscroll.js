class ScrollAndClick {
  static id = "Scroll and Click";
  selectors = ["a", "button", "span[role=treeitem]","button#load-more-posts"];
  triggerwords = ["se mere", "åbn", "flere kommentarer","se flere"].map(t => t.toLowerCase());
  seen = new WeakSet();
  
  maxScrolls = 200; // hard stop to prevent infinite loops
  scrollStep = 800; // px per scroll
  scrollDelay = 200; // ms between scrolls
  
   
  
  static isMatch() {
    return true;
  }

  static init() {
    return {};
  }

  static runInIframes = false;

  async* run(ctx) {
    let click = 0;
    let lastCount = document.body.getElementsByTagName("*").length;
    let stableTime = 0;


    while (true) {
      // scroll to bottom
	  

        //window.scrollBy({ top: this.scrollStep, left: 0, behavior: "smooth" });
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });

        await new Promise(r => setTimeout(r, 1000));

      //await new Promise(r => setTimeout(r, 1000));

      // click "load more" buttons if present
	  const selectstring = this.selectors.join(",");
      const elems = document.querySelectorAll(selectstring);
      for (const elem of elems) {
	  
	  const txt = (elem.innerText || elem.textContent || "").toLowerCase().trim();

	if (this.triggerwords.some(w => w.toLowerCase() === txt.toLowerCase())) {
	  console.log("triggered");
	  elem.click();
      click++;
	}


      }
      if (elems.length > 0) {
        ctx.log({ msg: "Clicked load more buttons", totalClicks: click, thisRound: elems.length });
      }

      // detect DOM changes
      let newCount = document.body.getElementsByTagName("*").length;
      if (newCount > lastCount) {
        lastCount = newCount;
        stableTime = 0;
      } else {
        stableTime += 1000;
      }

      // stop if nothing changes for 10s
      if (stableTime >= 10000) {
        ctx.log({ msg: "No new elements for 10 seconds, stopping scroll" });
        break;
      }
    }
  }
}
