status          text not null default 'draft'
                    check (status in ('draft', 'applied', 'discarded')),
  -- needs to add applying so that while applying the campgains there will be no copied
  
status          text not null default 'draft'
                    check (status in ('draft', 'applying', 'applied', 'discarded')),